/**
 * HUD 共用的衍生狀態 hooks（只讀 store 與 data；不做業務運算）。
 */
import { useSession } from '../store/useSession';
import { SCENES } from '../data/scenes';
import type { ConduitRun, ConduitSizeId, LevelId, SceneId, Zone } from '../types';
import { getLevelMeta, type LevelMeta } from './placeholderLevels';
import { useUi } from './uiStore';

export const SCENE_IDS: readonly SceneId[] = ['NX-4200', 'NX-3600', 'EX-4200', 'EX-3600'];

/** 與 App.tsx 相同的場景退回規則：store → URL ?scene= → NX-4200 */
const URL_SCENE = (() => {
  if (typeof window === 'undefined') return null;
  const s = new URLSearchParams(window.location.search).get('scene');
  return SCENE_IDS.includes(s as SceneId) ? (s as SceneId) : null;
})();

export function useSceneId(): SceneId {
  return useSession((s) => s.sceneId) ?? URL_SCENE ?? 'NX-4200';
}

export function useZone(): Zone {
  return SCENES[useSceneId()].zone;
}

/** 依區域的預設關卡（尚未 loadLevel 時顯示用） */
export function defaultLevelFor(zone: Zone): LevelId {
  return zone === 'EX' ? 'LV03' : 'LV01';
}

export function useLevel(): LevelMeta {
  const levelId = useSession((s) => s.levelId);
  const zone = useZone();
  return getLevelMeta(levelId ?? defaultLevelFor(zone));
}

/** 目前選取的管段（3D 中選取的 ConduitRun） */
export function useSelectedRun(): ConduitRun | null {
  const selection = useSession((s) => s.selection);
  const entities = useSession((s) => s.entities);
  const e = selection ? entities.find((x) => x.uid === selection) : undefined;
  return e && e.type === 'run' ? e : null;
}

/**
 * 彎管面板使用的管徑：3D 選取管段 → 材料欄選取 → 關卡第一個管徑。
 * EX 場景不允許 EMT，若殘留 EMT 選取則退回關卡管徑。
 */
export function useActiveSize(): ConduitSizeId {
  const run = useSelectedRun();
  const picked = useUi((s) => s.activeSize);
  const level = useLevel();
  const zone = useZone();
  const fallback = level.sizes[0] ?? (zone === 'EX' ? 'G22' : 'E25');
  const size = run?.size ?? picked ?? fallback;
  if (zone === 'EX' && size.startsWith('E')) return fallback;
  return size;
}
