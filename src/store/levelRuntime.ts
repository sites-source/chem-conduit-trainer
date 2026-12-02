/**
 * Orchestrator 整合層（T5-1）：把關卡、場景、機台與 Core 引擎接起來。純 TS，無 React。
 * UI 與 3D 只呼叫這裡，不自行組 ValidationContext。
 */
import { aabbToWorld, clearanceToWorld, equipmentSolidToWorld, type CollisionSolid } from '../core/collision';
import { traceRun } from '../core/bending';
import { autoRackClamp, portToWorld, RACK_SNAP_ZONE_MM } from '../core/snapping';
import { validate, type ValidationContext } from '../core/validator';
import { getEquipment } from '../data/equipment';
import { getLevel } from '../data/levels';
import { getScene } from '../data/scenes';
import type {
  ClearanceVolume,
  ConduitRun,
  LevelConfig,
  LevelId,
  PlacedEntity,
  PortFrame,
  RuleSetId,
  SceneConfig,
  SceneId,
  ValidationIssue,
  Vec3Mm,
} from '../types';

/** 依場景與機台可選特徵，產生世界座標剛體與淨空量體 */
export function sceneWorld(scene: SceneConfig, features: Readonly<Record<string, boolean>> = {}) {
  const solids: CollisionSolid[] = [];
  const clearanceVolumes: ClearanceVolume[] = [];
  const openTanks: { id: string; aabb: ReturnType<typeof aabbToWorld> }[] = [];
  for (const pl of scene.placements) {
    const eq = getEquipment(pl.equipmentId);
    for (const s of eq.solids) {
      if (s.optionalFeature) {
        const def = eq.optionalFeatures?.find((f) => f.key === s.optionalFeature)?.defaultOn ?? false;
        const on = features[`${pl.instanceId}/${s.optionalFeature}`] ?? def;
        if (!on) continue;
      }
      solids.push(equipmentSolidToWorld(s, pl));
    }
    for (const c of eq.clearances) clearanceVolumes.push(clearanceToWorld(c, pl));
    if (eq.kind === 'TANK') {
      const bund = eq.solids.find((s) => s.id === 'bund');
      if (bund) openTanks.push({ id: `${pl.instanceId}/open-tank`, aabb: aabbToWorld(bund.aabb, pl) });
    }
  }
  return { solids, clearanceVolumes, openTanks };
}

/** `<instanceId>/<portId>` → 世界座標端口 */
export function resolvePort(scene: SceneConfig, ref: string): PortFrame {
  const [instanceId, portId] = ref.split('/');
  const pl = scene.placements.find((p) => p.instanceId === instanceId);
  if (!pl) throw new Error(`Unknown equipment instance in port ref: ${ref}`);
  const port = getEquipment(pl.equipmentId).ports.find((p) => p.id === portId);
  if (!port) throw new Error(`Unknown port: ${ref}`);
  return portToWorld(port, pl);
}

export interface LevelRunInput {
  levelId: LevelId;
  sceneId: SceneId;
  ruleSet: RuleSetId;
  entities: readonly PlacedEntity[];
  features?: Readonly<Record<string, boolean>>;
}

export function buildValidationContext(input: LevelRunInput): ValidationContext {
  const scene = getScene(input.sceneId);
  const level = getLevel(input.levelId);
  const world = sceneWorld(scene, input.features);
  return {
    ruleSet: input.ruleSet,
    entities: input.entities,
    scene,
    solids: world.solids,
    clearanceVolumes: world.clearanceVolumes,
    openTanks: world.openTanks,
    ...(level.boxProtection ? { boxProtection: level.boxProtection } : {}),
  };
}

export function runLevelValidation(input: LevelRunInput): ValidationIssue[] {
  return validate(buildValidationContext(input));
}

/** 0–100 分：每個 fail −15、warn −5；有任何 fail 時上限 59（未過關） */
export function scoreIssues(issues: readonly ValidationIssue[]): number {
  const fails = issues.filter((i) => i.severity === 'fail').length;
  const warns = issues.filter((i) => i.severity === 'warn').length;
  const raw = Math.max(0, 100 - 15 * fails - 5 * warns);
  return fails > 0 ? Math.min(59, raw) : raw;
}

const MATCH_TOL_MM = 50;
const dist = (a: Vec3Mm, b: Vec3Mm) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** 玩家實體是否對應某個參考解答實體（零件：同品番且位置 ≤ 50mm；管路：同管徑且起訖點 ≤ 50mm） */
export function matchesSolutionEntity(placed: PlacedEntity, ref: PlacedEntity): boolean {
  if (placed.type !== ref.type) return false;
  if (placed.type === 'part' && ref.type === 'part') {
    return placed.partId === ref.partId && dist(placed.positionMm, ref.positionMm) <= MATCH_TOL_MM;
  }
  const a = placed as ConduitRun;
  const b = ref as ConduitRun;
  if (a.size !== b.size) return false;
  return dist(a.startMm, b.startMm) <= MATCH_TOL_MM && dist(traceRun(a).endMm, traceRun(b).endMm) <= MATCH_TOL_MM;
}

/** 各步驟完成狀態（教學模式步驟條） */
export function stepProgress(level: LevelConfig, entities: readonly PlacedEntity[]): boolean[] {
  return level.steps.map((step) =>
    step.solutionUids.every((uid) => {
      const ref = level.solution.find((e) => e.uid === uid);
      return ref !== undefined && entities.some((e) => matchesSolutionEntity(e, ref));
    }),
  );
}

/** 教學鬼影：目前第一個未完成步驟的參考實體 */
export function ghostEntities(level: LevelConfig, entities: readonly PlacedEntity[]): PlacedEntity[] {
  const done = stepProgress(level, entities);
  const idx = done.findIndex((d) => !d);
  if (idx < 0) return [];
  const uids = new Set(level.steps[idx]!.solutionUids);
  return level.solution.filter((e) => uids.has(e.uid) && !entities.some((p) => matchesSolutionEntity(p, e)));
}

/** 放置吸附：同品番鬼影位於 snapMm 內時回傳鬼影（位置、角度、長度照抄） */
export function snapToGhost(level: LevelConfig, partId: string, pointMm: Vec3Mm, snapMm = 150): PlacedEntity | null {
  let best: { e: PlacedEntity; d: number } | null = null;
  for (const e of level.solution) {
    if (e.type !== 'part' || e.partId !== partId) continue;
    const d = dist(e.positionMm, pointMm);
    if (d <= snapMm && (!best || d < best.d)) best = { e, d };
  }
  return best?.e ?? null;
}

/** 管路是否接通起點與終點（終點為端口或 QR 線槽） */
export function isConnected(level: LevelConfig, sceneId: SceneId, entities: readonly PlacedEntity[]): boolean {
  const scene = getScene(sceneId);
  const from = resolvePort(scene, level.fromPort).positionMm;
  const runs = entities.filter((e): e is ConduitRun => e.type === 'run');
  const toPoint = (p: Vec3Mm): boolean => {
    if (level.toPort === 'RACK') {
      const rack = scene.cableRack;
      if (!rack) return false;
      const zTo = rack.zFromMm + 300;
      const near = (z: number) => Math.abs(p.z - z) <= RACK_SNAP_ZONE_MM + 40;
      return p.x >= rack.xFromMm && p.x <= rack.xToMm && p.y >= rack.bottomYMm - 200 && (near(rack.zFromMm) || near(zTo) || (p.z > rack.zFromMm && p.z < zTo));
    }
    return dist(p, resolvePort(scene, level.toPort).positionMm) <= 200;
  };
  // 允許多段管路經由接頭／箱體串接：以端點鄰近（≤ 400mm）建立連通圖
  const ends = runs.map((r) => ({ a: r.startMm, b: traceRun(r).endMm }));
  const reached = new Set<number>();
  const queue: number[] = [];
  ends.forEach((e, i) => {
    if (dist(e.a, from) <= 50 || dist(e.b, from) <= 50) {
      reached.add(i);
      queue.push(i);
    }
  });
  while (queue.length) {
    const i = queue.shift()!;
    const e = ends[i]!;
    if (toPoint(e.a) || toPoint(e.b)) return true;
    ends.forEach((f, j) => {
      if (reached.has(j)) return;
      if ([e.a, e.b].some((p) => [f.a, f.b].some((q) => dist(p, q) <= 400))) {
        reached.add(j);
        queue.push(j);
      }
    });
  }
  return false;
}

export interface LevelResult {
  issues: ValidationIssue[];
  score: number;
  connected: boolean;
  passed: boolean;
}

/** 提交驗收：法規檢核＋接通判定＋評分 */
export function evaluateLevel(input: LevelRunInput): LevelResult {
  const level = getLevel(input.levelId);
  const issues = runLevelValidation(input);
  const connected = isConnected(level, input.sceneId, input.entities);
  if (!connected) {
    issues.push({
      ruleKey: 'level.not-connected',
      severity: 'fail',
      message: `管路尚未由 ${level.fromPort} 接通至 ${level.toPort === 'RACK' ? 'QR 線槽' : level.toPort}`,
      ruleRef: '關卡目標',
      ruleSet: input.ruleSet,
      entityUids: [],
      focusMm: resolvePort(getScene(input.sceneId), level.fromPort).positionMm,
    });
  }
  const score = scoreIssues(issues);
  return { issues, score, connected, passed: connected && !issues.some((i) => i.severity === 'fail') };
}

// ───────────────────────── 編輯輔助（UI／3D 共用） ─────────────────────────

let uidSeq = 0;
/** 新實體 uid（`<prefix>-<時間36進位>-<序號>`） */
export function newUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidSeq}`;
}

/** 自動線槽夾具的 uid 前綴：`<runUid>~rack` */
const rackPrefix = (runUid: string) => `${runUid}~rack`;

/**
 * 依管路目前形狀，重算該管路的自動線槽支持金具＋パイラッククリップ（計畫書 §4.3：EMT 近接 QR 線槽 80mm 內自動渲染）。
 * 回傳應移除的舊 uid 與應新增的零件；非 EMT 或場景無線槽時只移除舊件。
 */
export function syncRackClamps(
  sceneId: SceneId,
  entities: readonly PlacedEntity[],
  runUid: string,
  side: 'top' | 'bottom',
): { remove: string[]; add: PlacedEntity[] } {
  const prefix = rackPrefix(runUid);
  const remove = entities.filter((e) => e.uid.startsWith(prefix)).map((e) => e.uid);
  const run = entities.find((e): e is ConduitRun => e.type === 'run' && e.uid === runUid);
  const rack = getScene(sceneId).cableRack;
  if (!run || !rack) return { remove, add: [] };
  const placements = autoRackClamp(run, rack, side);
  const add: PlacedEntity[] = placements.flatMap((c, i) => [
    { type: 'part', uid: `${prefix}-bracket${i}`, partId: c.bracket.partId, positionMm: c.bracket.positionMm, rotationDeg: c.bracket.rotationDeg, rackClampSide: side },
    { type: 'part', uid: `${prefix}-clip${i}`, partId: c.clip.partId, positionMm: c.clip.positionMm, rotationDeg: c.clip.rotationDeg, rackClampSide: side, attachedTo: runUid },
  ]);
  return { remove, add };
}

/** 管路目前終點與方向（續接下一段、選擇彎管方向用） */
export function runEnd(run: ConduitRun): { endMm: Vec3Mm; endDir: { x: number; y: number; z: number } } {
  const t = traceRun(run);
  return { endMm: t.endMm, endDir: t.endDir };
}

/** 與目前方向垂直的六軸彎管方向候選（±X／±Y／±Z 中與 dir 正交者） */
export function bendDirections(dir: { x: number; y: number; z: number }): { x: number; y: number; z: number }[] {
  const axes = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
  ];
  return axes.filter((a) => Math.abs(a.x * dir.x + a.y * dir.y + a.z * dir.z) < 1e-6);
}

/** 依關卡起點端口建立新管路（空段落） */
export function startRunAtPort(levelId: LevelId, sceneId: SceneId, size: ConduitRun['size'], uid = newUid('run')): ConduitRun {
  const level = getLevel(levelId);
  const port = resolvePort(getScene(sceneId), level.fromPort);
  return { type: 'run', uid, size, startMm: port.positionMm, startDir: port.normal, segments: [], startPortRef: level.fromPort };
}
