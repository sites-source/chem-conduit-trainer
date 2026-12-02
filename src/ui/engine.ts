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
 * Offset S 彎落實為管段：θ 彎＋直管＋反向 θ 彎（鞋模半徑 R）。
 * computeOffset 的 Travel 為彎點（切線交點）距離；兩彎弧之間的直管＝Travel − 2R·tan(θ/2)，
 * 使彎弧後的實際偏移量仍等於 O。直管 < 0（O 太小）時回傳 null。
 * 契約缺口：Core 尚未提供「offset → RunSegment[]」，此換算暫置於轉接層。
 */
export function offsetStraightMm(offsetMm: number, angleDeg: number, radiusMm: number): { travelMm: number; straightMm: number } | null {
  const r = readOffset({ offsetMm, angleDeg });
  if (!r) return null;
  const straightMm = r.travelMm - 2 * radiusMm * Math.tan((angleDeg * Math.PI) / 360);
  return straightMm >= 0 ? { travelMm: r.travelMm, straightMm } : null;
}
