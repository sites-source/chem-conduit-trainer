import type { Deg, Mm } from './common';

/**
 * 彎管計算 I/O 契約（Core Engine 實作於 src/core/bending；UI 只呼叫、不自行運算）。
 * 依 Gate 1：RSG 半徑＝CACTUS 鞋模中心半徑；扣除值／伸長量為幾何計算值（非カクタス官方表）。
 */
export interface Bend90Result {
  radiusMm: Mm;
  /** 90° 中心線弧長 πR/2 */
  arcLengthMm: Mm;
  /** 伸長量 Gain＝2R − πR/2（兩切線長和 − 弧長） */
  gainMm: Mm;
  /** 內側半徑 R − OD/2 */
  innerRadiusMm: Mm;
  calculated: true;
}

export interface OffsetInput {
  offsetMm: Mm;
  angleDeg: Deg;
}

export interface OffsetResult {
  /** 兩彎點間距 O × csc θ */
  travelMm: Mm;
  /** 縮短量 O × tan(θ/2) */
  shrinkMm: Mm;
  /** 本次彎管累計角度（2θ） */
  cumulativeDeg: Deg;
}

export interface SaddleInput {
  points: 3 | 4;
  /** 障礙物外徑 */
  obstacleOdMm: Mm;
  /** 與障礙物表面的淨空 */
  clearanceMm: Mm;
  /** 3 點：中心彎角；4 點：兩側 offset 角 */
  angleDeg: Deg;
}

export interface SaddleResult {
  /** 需越過的高度（障礙外徑＋淨空） */
  riseMm: Mm;
  /** 各彎點沿管軸位置（以第一彎點為 0） */
  markPositionsMm: readonly Mm[];
  /** 各彎點角度（正負表示方向） */
  bendAnglesDeg: readonly Deg[];
  shrinkMm: Mm;
  cumulativeDeg: Deg;
}

/** EMT 成品彎頭 Z 形偏移（兩個 DS03＋カップリング） */
export interface EmtFactoryOffsetResult {
  /** 可達最小偏移量 2×(R + L2)（計算值） */
  minOffsetMm: Mm;
  cumulativeDeg: Deg;
}
