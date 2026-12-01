/**
 * UI ↔ Core Engine 轉接層（唯一呼叫 src/core/bending 的地方）。
 * UI 不自行做彎管運算；Core 尚未就緒或輸入不合法時回傳 null，畫面顯示「—」。
 */
import type {
  Bend90Result,
  ConduitRun,
  EmtFactoryOffsetResult,
  EmtSizeId,
  OffsetInput,
  OffsetResult,
  RsgSizeId,
  RunSegment,
  SaddleInput,
  SaddleResult,
  ValidationIssue,
} from '../types';
import * as bendingModule from '../core/bending';

/** Core Engine（T3-1）公開介面；以型別指派確認其簽章與 src/types/bending.ts 一致 */
interface BendingModule {
  computeBend90(size: RsgSizeId): Bend90Result;
  computeOffset(input: OffsetInput): OffsetResult;
  computeSaddle(input: SaddleInput): SaddleResult;
  computeEmtFactoryOffset(size: EmtSizeId): EmtFactoryOffsetResult;
  cumulativeBendDeg(segments: readonly RunSegment[]): number;
}

const bending: BendingModule | null = bendingModule;

function safe<T>(fn: () => T): T | null {
  try {
    const r = fn();
    return r ?? null;
  } catch {
    return null;
  }
}

/** Core 是否已接上（UI 用於顯示「引擎未就緒」） */
export const engineLive = bending !== null;

export const readBend90 = (size: RsgSizeId): Bend90Result | null =>
  bending ? safe(() => bending.computeBend90(size)) : null;

export const readOffset = (input: OffsetInput): OffsetResult | null =>
  bending ? safe(() => bending.computeOffset(input)) : null;

export const readSaddle = (input: SaddleInput): SaddleResult | null =>
  bending ? safe(() => bending.computeSaddle(input)) : null;

export const readEmtFactoryOffset = (size: EmtSizeId): EmtFactoryOffsetResult | null =>
  bending ? safe(() => bending.computeEmtFactoryOffset(size)) : null;

/** 選取管段已存在的彎角合計（Core：cumulativeBendDeg；成品彎頭以 90° 計） */
export function existingRunBendDeg(run: ConduitRun | null): number {
  if (!run || !bending) return 0;
  return safe(() => bending.cumulativeBendDeg(run.segments)) ?? 0;
}

/**
 * 【暫行計分】契約缺口：LevelConfig／validator 尚未定義計分規則（T5-1 由 Orchestrator 定案）。
 * 暫以 PASS＝1、WARN＝0.5、FAIL＝0 加權平均；任一 FAIL 上限 59。
 */
export function interimScore(issues: readonly ValidationIssue[]): number | null {
  if (issues.length === 0) return null;
  let pts = 0;
  let fail = false;
  for (const i of issues) {
    if (i.severity === 'pass') pts += 1;
    else if (i.severity === 'warn') pts += 0.5;
    else fail = true;
  }
  const raw = Math.round((pts / issues.length) * 100);
  return fail ? Math.min(raw, 59) : raw;
}
