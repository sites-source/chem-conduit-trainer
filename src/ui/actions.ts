/**
 * HUD 按鈕 → store / levelRuntime 的呼叫序列（不含幾何或檢核運算）。
 * 每個管路修改都是一次 updateEntity（可 undo）；EMT 在 NX 場景改動後依 syncRackClamps 重算線槽夾具。
 */
import { getPart, getShoeForSize, PARTS } from '../data/catalog';
import { getLevel } from '../data/levels';
import { getScene } from '../data/scenes';
import { sessionStore } from '../store';
import { evaluateLevel, startRunAtPort, syncRackClamps } from '../store/levelRuntime';
import type { ConduitRun, ConduitSizeId, Dir3, LevelId, RunSegment, SceneId } from '../types';
import { offsetStraightMm } from './engine';
import { uiStore } from './uiStore';

const st = () => sessionStore.getState();

/** 關卡／場景切換：loadLevel ＋ 管徑重設為關卡第一個 */
export function switchLevel(levelId: LevelId, sceneId: SceneId): void {
  const level = getLevel(levelId);
  const scene = level.sceneIds.includes(sceneId) ? sceneId : level.sceneIds[0]!;
  st().loadLevel(levelId, scene);
  st().setActiveSize(level.sizes[0] ?? null);
  uiStore.getState().setRackSide(null);
  uiStore.getState().setLastResult(null);
  uiStore.getState().setReportOpen(false);
}

/** 提交驗收：evaluateLevel → setIssues＋setSubmitted，並開啟報告抽屜 */
export function submitLevel(): void {
  const s = st();
  if (!s.levelId || !s.sceneId) return;
  const result = evaluateLevel({ levelId: s.levelId, sceneId: s.sceneId, ruleSet: s.ruleSet, entities: s.entities, features: s.features });
  s.setIssues(result.issues);
  s.setSubmitted(true);
  const ui = uiStore.getState();
  ui.setLastResult({ score: result.score, passed: result.passed, connected: result.connected });
  ui.setReportOpen(true);
  ui.pushToast(result.passed ? `過關 · ${result.score} 分` : `未過關 · ${result.score} 分`, result.passed ? 'pass' : 'fail');
}

/** 教學「示範解答」：依安裝順序逐一 addEntity（已存在的 uid 略過） */
export function loadSolution(): void {
  const s = st();
  if (!s.levelId) return;
  for (const e of getLevel(s.levelId).solution) {
    if (st().entities.some((x) => x.uid === e.uid)) continue;
    st().addEntity(e);
  }
}

function effectiveRackSide(): 'top' | 'bottom' {
  const s = st();
  return uiStore.getState().rackSide ?? (s.levelId ? getLevel(s.levelId).rackSide : undefined) ?? 'top';
}

/** EMT 管路改動後重算自動線槽夾具（非 EMT 或場景無線槽時只會移除殘留件） */
export function resyncRack(runUid: string): void {
  const s = st();
  if (!s.sceneId || !getScene(s.sceneId).cableRack) return;
  const run = s.entities.find((e): e is ConduitRun => e.type === 'run' && e.uid === runUid);
  if (!run || !run.size.startsWith('E')) return;
  const { remove, add } = syncRackClamps(s.sceneId, s.entities, runUid, effectiveRackSide());
  const same =
    remove.length === add.length &&
    add.every((a) => {
      const old = st().entities.find((e) => e.uid === a.uid);
      return old !== undefined && JSON.stringify(old) === JSON.stringify(a);
    });
  if (same) return;
  remove.forEach((uid) => st().removeEntity(uid));
  add.forEach((e) => st().addEntity(e));
}

export function setRackSide(side: 'top' | 'bottom'): void {
  uiStore.getState().setRackSide(side);
  const uid = st().activeRunUid;
  if (uid) resyncRack(uid);
}

/** 從關卡起點端口開始新管路 */
export function startRun(size: ConduitSizeId): void {
  const s = st();
  if (!s.levelId || !s.sceneId) return;
  const run = startRunAtPort(s.levelId, s.sceneId, size);
  s.addEntity(run);
  s.setActiveRun(run.uid);
  s.select(run.uid);
}

function activeRun(): ConduitRun | null {
  const s = st();
  const e = s.entities.find((x) => x.uid === s.activeRunUid);
  return e && e.type === 'run' ? e : null;
}

function appendSegments(segs: readonly RunSegment[]): void {
  const run = activeRun();
  if (!run) return;
  st().updateEntity({ ...run, segments: [...run.segments, ...segs] });
  resyncRack(run.uid);
}

export function addStraight(lengthMm: number): void {
  if (lengthMm > 0) appendSegments([{ kind: 'straight', lengthMm }]);
}

/** RSG 現場彎：半徑鎖定為 CACTUS 鞋模中心半徑 */
export function addShoeBend(angleDeg: number, towardDir: Dir3): void {
  const run = activeRun();
  if (!run) return;
  const shoe = getShoeForSize(run.size);
  appendSegments([{ kind: 'bend', angleDeg, radiusMm: shoe.centerRadiusMm, shoeId: shoe.id, towardDir }]);
}

/** RSG Offset：θ 彎（朝 dir）＋直管＋反向 θ 彎（回到原方向 endDir） */
export function addOffset(offsetMm: number, angleDeg: number, towardDir: Dir3, endDir: Dir3): boolean {
  const run = activeRun();
  if (!run) return false;
  const shoe = getShoeForSize(run.size);
  const o = offsetStraightMm(offsetMm, angleDeg, shoe.centerRadiusMm);
  if (!o) return false;
  appendSegments([
    { kind: 'bend', angleDeg, radiusMm: shoe.centerRadiusMm, shoeId: shoe.id, towardDir },
    { kind: 'straight', lengthMm: o.straightMm },
    { kind: 'bend', angleDeg, radiusMm: shoe.centerRadiusMm, shoeId: shoe.id, towardDir: endDir },
  ]);
  return true;
}

/** EMT 成品 90° 彎頭（DS03，依管徑自型錄取品番） */
export function ds03For(size: ConduitSizeId): string | null {
  return PARTS.find((p) => p.kind === 'emt-normal-bend' && p.sizes.includes(size))?.id ?? null;
}

export function addFactoryBend(towardDir: Dir3): void {
  const run = activeRun();
  if (!run) return;
  const partId = ds03For(run.size);
  if (!partId || getPart(partId).kind !== 'emt-normal-bend') return;
  appendSegments([{ kind: 'factory-bend', partId, towardDir }]);
}

export function removeLastSegment(): void {
  const run = activeRun();
  if (!run || run.segments.length === 0) return;
  st().updateEntity({ ...run, segments: run.segments.slice(0, -1) });
  resyncRack(run.uid);
}

export function finishRun(): void {
  st().setActiveRun(null);
}
