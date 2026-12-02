import { createStore } from 'zustand/vanilla';
import type {
  ConduitSizeId,
  LevelId,
  PlacedEntity,
  PlayMode,
  RuleSetId,
  SceneId,
  ValidationIssue,
  Vec3Mm,
} from '../types';

/** 施工時間軸上的一筆可復原動作 */
export type TimelineAction =
  | { op: 'add'; entity: PlacedEntity }
  | { op: 'update'; before: PlacedEntity; after: PlacedEntity }
  | { op: 'remove'; entity: PlacedEntity; index: number };

export type ToolMode = 'assemble' | 'bend';
export type AxisLock = 'none' | 'x' | 'y' | 'z';
export type Workplane = 'XY' | 'XZ' | 'YZ';
export type ColorMode = 'real' | 'bim';
export type ViewPreset = 'free' | 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export interface SessionData {
  // ---- 關卡情境（切換關卡時整組重置） ----
  levelId: LevelId | null;
  sceneId: SceneId | null;
  mode: PlayMode;
  ruleSet: RuleSetId;
  /** 場景實體，依加入順序保存（Map 序 = 安裝順序，供 DAG 驗證） */
  entities: readonly PlacedEntity[];
  /** 已執行動作（undo 堆疊） */
  past: readonly TimelineAction[];
  /** 已復原動作（redo 堆疊） */
  future: readonly TimelineAction[];
  selection: string | null;
  /** 材料欄選中、準備放置的零件 ID（null＝未在放置模式） */
  placingPartId: string | null;
  /** 目前操作的管徑（彎管面板／佈管） */
  activeSize: ConduitSizeId | null;
  /** 正在編輯的管路 uid */
  activeRunUid: string | null;
  issues: readonly ValidationIssue[];
  submitted: boolean;
  /** 機台可選特徵開關（例 'CDS-01/exhaust'） */
  features: Readonly<Record<string, boolean>>;
  // ---- 視圖與工具（不進 undo） ----
  toolMode: ToolMode;
  axisLock: AxisLock;
  workplane: Workplane;
  colorMode: ColorMode;
  showClearance: boolean;
  showHumanScale: boolean;
  bendPanelOpen: boolean;
  viewPreset: ViewPreset;
  /** 飛鏡請求（遞增 seq 讓相同目標可重複觸發） */
  cameraFocus: { targetMm: Vec3Mm; seq: number } | null;
}

export interface SessionActions {
  loadLevel(levelId: LevelId, sceneId: SceneId): void;
  resetLevel(): void;
  setMode(mode: PlayMode): void;
  setRuleSet(ruleSet: RuleSetId): void;

  addEntity(entity: PlacedEntity): void;
  updateEntity(entity: PlacedEntity): void;
  removeEntity(uid: string): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;

  select(uid: string | null): void;
  setPlacingPart(partId: string | null): void;
  setActiveSize(size: ConduitSizeId | null): void;
  setActiveRun(uid: string | null): void;
  setIssues(issues: readonly ValidationIssue[]): void;
  setSubmitted(submitted: boolean): void;
  setFeature(key: string, on: boolean): void;

  setToolMode(mode: ToolMode): void;
  toggleToolMode(): void;
  setAxisLock(axis: AxisLock): void;
  setWorkplane(plane: Workplane): void;
  toggleColorMode(): void;
  toggleClearance(): void;
  toggleHumanScale(): void;
  toggleBendPanel(): void;
  setViewPreset(view: ViewPreset): void;
  focusCamera(targetMm: Vec3Mm): void;
}

export type SessionState = SessionData & SessionActions;

/** 關卡情境初始值（切換關卡時套用，確保無殘留） */
const levelScopedInitial = (): Pick<
  SessionData,
  'entities' | 'past' | 'future' | 'selection' | 'placingPartId' | 'activeRunUid' | 'issues' | 'submitted' | 'features' | 'cameraFocus'
> => ({
  entities: [],
  past: [],
  future: [],
  selection: null,
  placingPartId: null,
  activeRunUid: null,
  issues: [],
  submitted: false,
  features: {},
  cameraFocus: null,
});

export const initialSessionData = (): SessionData => ({
  levelId: null,
  sceneId: null,
  mode: 'guided',
  ruleSet: 'TW_CNS',
  ...levelScopedInitial(),
  activeSize: null,
  toolMode: 'assemble',
  axisLock: 'none',
  workplane: 'XZ',
  colorMode: 'real',
  showClearance: true,
  showHumanScale: false,
  bendPanelOpen: true,
  viewPreset: 'free',
});

function applyAction(entities: readonly PlacedEntity[], a: TimelineAction): PlacedEntity[] {
  switch (a.op) {
    case 'add':
      return [...entities, a.entity];
    case 'update':
      return entities.map((e) => (e.uid === a.after.uid ? a.after : e));
    case 'remove':
      return entities.filter((e) => e.uid !== a.entity.uid);
  }
}

function revertAction(entities: readonly PlacedEntity[], a: TimelineAction): PlacedEntity[] {
  switch (a.op) {
    case 'add':
      return entities.filter((e) => e.uid !== a.entity.uid);
    case 'update':
      return entities.map((e) => (e.uid === a.before.uid ? a.before : e));
    case 'remove': {
      const next = [...entities];
      next.splice(a.index, 0, a.entity);
      return next;
    }
  }
}

/** 建立獨立 Store（測試用每次新建；App 使用 sessionStore 單例） */
export function createSessionStore(init: Partial<SessionData> = {}) {
  return createStore<SessionState>()((set, get) => {
    /** 執行新動作：推入 past、清空 future、驗收結果失效 */
    const commit = (a: TimelineAction) =>
      set((s) => ({
        entities: applyAction(s.entities, a),
        past: [...s.past, a],
        future: [],
        issues: [],
        submitted: false,
      }));

    return {
      ...initialSessionData(),
      ...init,

      loadLevel: (levelId, sceneId) => set({ levelId, sceneId, ...levelScopedInitial() }),
      resetLevel: () => set(levelScopedInitial()),
      setMode: (mode) => set({ mode, issues: [], submitted: false }),
      setRuleSet: (ruleSet) => set({ ruleSet, issues: [], submitted: false }),

      addEntity: (entity) => {
        if (get().entities.some((e) => e.uid === entity.uid)) {
          throw new Error(`duplicate entity uid: ${entity.uid}`);
        }
        commit({ op: 'add', entity });
      },
      updateEntity: (entity) => {
        const before = get().entities.find((e) => e.uid === entity.uid);
        if (!before) throw new Error(`unknown entity uid: ${entity.uid}`);
        commit({ op: 'update', before, after: entity });
      },
      removeEntity: (uid) => {
        const { entities, selection } = get();
        const index = entities.findIndex((e) => e.uid === uid);
        const entity = entities[index];
        if (!entity) return;
        commit({ op: 'remove', entity, index });
        if (selection === uid) set({ selection: null });
        if (get().activeRunUid === uid) set({ activeRunUid: null });
      },
      undo: () =>
        set((s) => {
          const a = s.past[s.past.length - 1];
          if (!a) return {};
          return {
            entities: revertAction(s.entities, a),
            past: s.past.slice(0, -1),
            future: [...s.future, a],
            issues: [],
            submitted: false,
          };
        }),
      redo: () =>
        set((s) => {
          const a = s.future[s.future.length - 1];
          if (!a) return {};
          return {
            entities: applyAction(s.entities, a),
            past: [...s.past, a],
            future: s.future.slice(0, -1),
            issues: [],
            submitted: false,
          };
        }),
      canUndo: () => get().past.length > 0,
      canRedo: () => get().future.length > 0,

      select: (uid) => set({ selection: uid }),
      setPlacingPart: (placingPartId) => set({ placingPartId }),
      setActiveSize: (activeSize) => set({ activeSize }),
      setActiveRun: (activeRunUid) => set({ activeRunUid }),
      setIssues: (issues) => set({ issues }),
      setSubmitted: (submitted) => set({ submitted }),
      setFeature: (key, on) => set((s) => ({ features: { ...s.features, [key]: on } })),

      setToolMode: (toolMode) => set({ toolMode }),
      toggleToolMode: () => set((s) => ({ toolMode: s.toolMode === 'assemble' ? 'bend' : 'assemble' })),
      setAxisLock: (axisLock) => set((s) => ({ axisLock: s.axisLock === axisLock ? 'none' : axisLock })),
      setWorkplane: (workplane) => set({ workplane }),
      toggleColorMode: () => set((s) => ({ colorMode: s.colorMode === 'real' ? 'bim' : 'real' })),
      toggleClearance: () => set((s) => ({ showClearance: !s.showClearance })),
      toggleHumanScale: () => set((s) => ({ showHumanScale: !s.showHumanScale })),
      toggleBendPanel: () => set((s) => ({ bendPanelOpen: !s.bendPanelOpen })),
      setViewPreset: (viewPreset) => set({ viewPreset }),
      focusCamera: (targetMm) =>
        set((s) => ({ cameraFocus: { targetMm, seq: (s.cameraFocus?.seq ?? 0) + 1 } })),
    };
  });
}

export type SessionStore = ReturnType<typeof createSessionStore>;

/** App 使用的單例 */
export const sessionStore = createSessionStore();
