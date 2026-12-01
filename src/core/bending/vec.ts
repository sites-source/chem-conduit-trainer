/**
 * 純 TS 向量／折線小工具（mm 空間）。bending／snapping／collision／validator 共用。
 * 不依賴 three，確保核心數學可在任何環境執行。
 */
import type { Dir3, Vec3Mm } from '../../types';

export type V3 = Vec3Mm | Dir3;

export const v3 = (x: number, y: number, z: number): Vec3Mm => ({ x, y, z });
export const add = (a: V3, b: V3): Vec3Mm => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: V3, b: V3): Vec3Mm => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: V3, s: number): Vec3Mm => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: V3, b: V3): Vec3Mm => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const len = (a: V3): number => Math.hypot(a.x, a.y, a.z);
export const dist = (a: V3, b: V3): number => len(sub(a, b));
export const lerp = (a: V3, b: V3, t: number): Vec3Mm => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/** 單位化；零向量拋錯（避免 NaN 擴散到幾何層） */
export function norm(a: V3): Dir3 {
  const l = len(a);
  if (!(l > 1e-12)) throw new RangeError('Cannot normalise a zero-length vector');
  return { x: a.x / l, y: a.y / l, z: a.z / l };
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const deg2rad = (d: number): number => (d * Math.PI) / 180;
export const rad2deg = (r: number): number => (r * 180) / Math.PI;

/** 點到線段最近點參數 t∈[0,1] */
export function closestTOnSegment(p: V3, a: V3, b: V3): number {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  if (l2 < 1e-12) return 0;
  return clamp(dot(sub(p, a), ab) / l2, 0, 1);
}

export function pointSegmentDistance(p: V3, a: V3, b: V3): number {
  return dist(p, lerp(a, b, closestTOnSegment(p, a, b)));
}

/** 兩線段最近點（Ericson, Real-Time Collision Detection §5.1.9） */
export function segmentSegmentClosest(
  p1: V3,
  q1: V3,
  p2: V3,
  q2: V3,
): { distance: number; c1: Vec3Mm; c2: Vec3Mm } {
  const d1 = sub(q1, p1);
  const d2 = sub(q2, p2);
  const r = sub(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  const EPS = 1e-12;
  let s: number;
  let t: number;
  if (a <= EPS && e <= EPS) {
    s = 0;
    t = 0;
  } else if (a <= EPS) {
    s = 0;
    t = clamp(f / e, 0, 1);
  } else {
    const c = dot(d1, r);
    if (e <= EPS) {
      t = 0;
      s = clamp(-c / a, 0, 1);
    } else {
      const b = dot(d1, d2);
      const denom = a * e - b * b;
      s = denom > EPS ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp((b - c) / a, 0, 1);
      }
    }
  }
  const c1 = add(p1, scale(d1, s));
  const c2 = add(p2, scale(d2, t));
  return { distance: dist(c1, c2), c1, c2 };
}

/** 折線總長 */
export function polylineLength(pts: readonly V3[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1]!, pts[i]!);
  return s;
}

export interface PolylineProjection {
  /** 自折線起點的弧長位置 */
  s: number;
  /** 點到折線距離 */
  distance: number;
  point: Vec3Mm;
  /** 所在線段的切線方向 */
  tangent: Dir3;
}

/** 將點投影到折線，回傳弧長位置與距離 */
export function projectOntoPolyline(p: V3, pts: readonly V3[]): PolylineProjection {
  if (pts.length < 2) throw new RangeError('Polyline needs at least 2 points');
  let best: PolylineProjection | null = null;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const segLen = dist(a, b);
    if (segLen < 1e-9) continue;
    const t = closestTOnSegment(p, a, b);
    const q = lerp(a, b, t);
    const d = dist(p, q);
    if (!best || d < best.distance - 1e-9) {
      best = { s: acc + t * segLen, distance: d, point: q, tangent: norm(sub(b, a)) };
    }
    acc += segLen;
  }
  if (!best) throw new RangeError('Degenerate polyline');
  return best;
}

/** 折線上弧長 s 處的點 */
export function pointAtArcLength(pts: readonly V3[], s: number): Vec3Mm {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const l = dist(a, b);
    if (acc + l >= s && l > 0) return lerp(a, b, (s - acc) / l);
    acc += l;
  }
  const last = pts[pts.length - 1]!;
  return { x: last.x, y: last.y, z: last.z };
}
