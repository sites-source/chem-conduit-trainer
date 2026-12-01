/**
 * 解析式碰撞形狀與帶號距離（mm）。
 * 負值＝穿透深度，正值＝表面間距。凸形狀的 SDF 沿線段為凸函數，故以黃金分割搜尋求極小值。
 */
import type { AabbMm, ClearanceVolume, Dir3, Mm, Vec3Mm } from '../../types';
import { add, dist, dot, lerp, norm, pointSegmentDistance, scale, segmentSegmentClosest, sub, v3 } from '../bending/vec';

export type ConvexShape =
  | { kind: 'box'; aabb: AabbMm }
  /** 線段＋半徑（圓頭）；管路的每一段 */
  | { kind: 'capsule'; a: Vec3Mm; b: Vec3Mm; radiusMm: Mm }
  /** 平頭有限圓柱（障礙管、立管） */
  | { kind: 'cylinder'; a: Vec3Mm; b: Vec3Mm; radiusMm: Mm }
  /** 開門掃掠扇形柱（|sweep| ≤ 180 時為凸） */
  | { kind: 'sector'; hingeMm: Vec3Mm; radiusMm: Mm; heightMm: Mm; closedDir: Dir3; sweepDeg: number };

export type CollisionShape = ConvexShape | { kind: 'tube'; points: readonly Vec3Mm[]; radiusMm: Mm };

/** 繞 +Y 旋轉（度；右手定則，與 snapping.rotateY 相同） */
function rotY(v: Dir3, deg: number): Vec3Mm {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: c * v.x + s * v.z, y: v.y, z: -s * v.x + c * v.z };
}

export function boxSdf(p: Vec3Mm, b: AabbMm): Mm {
  const cx = (b.min.x + b.max.x) / 2;
  const cy = (b.min.y + b.max.y) / 2;
  const cz = (b.min.z + b.max.z) / 2;
  const qx = Math.abs(p.x - cx) - (b.max.x - b.min.x) / 2;
  const qy = Math.abs(p.y - cy) - (b.max.y - b.min.y) / 2;
  const qz = Math.abs(p.z - cz) - (b.max.z - b.min.z) / 2;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return outside + Math.min(Math.max(qx, qy, qz), 0);
}

function cylinderSdf(p: Vec3Mm, a: Vec3Mm, b: Vec3Mm, r: Mm): Mm {
  const axis = sub(b, a);
  const h = Math.hypot(axis.x, axis.y, axis.z);
  const u = norm(axis);
  const ap = sub(p, a);
  const t = dot(ap, u);
  const radial = dist(ap, scale(u, t));
  const dr = radial - r;
  const dh = Math.max(-t, t - h);
  return Math.hypot(Math.max(dr, 0), Math.max(dh, 0)) + Math.min(Math.max(dr, dh), 0);
}

/** 開門扇形柱的 2D（XZ）帶號距離 */
function sectorSdf2d(q: Vec3Mm, s: Extract<ConvexShape, { kind: 'sector' }>): Mm {
  const c = norm(v3(s.closedDir.x, 0, s.closedDir.z));
  const p90 = rotY(c, 90);
  const e2 = rotY(c, s.sweepDeg);
  const rq = Math.hypot(q.x, q.z);
  const phi = Math.atan2(dot(q, p90), dot(q, c)) * (180 / Math.PI);
  const lo = Math.min(0, s.sweepDeg);
  const hi = Math.max(0, s.sweepDeg);
  const o = v3(0, 0, 0);
  const edge = Math.min(pointSegmentDistance(q, o, scale(c, s.radiusMm)), pointSegmentDistance(q, o, scale(e2, s.radiusMm)));
  const inAngle = phi >= lo - 1e-9 && phi <= hi + 1e-9;
  if (inAngle && rq <= s.radiusMm) return -Math.min(s.radiusMm - rq, edge);
  if (inAngle) return Math.min(rq - s.radiusMm, edge);
  return edge;
}

/** 凸形狀 SDF */
export function sdf(shape: ConvexShape, p: Vec3Mm): Mm {
  switch (shape.kind) {
    case 'box':
      return boxSdf(p, shape.aabb);
    case 'capsule':
      return pointSegmentDistance(p, shape.a, shape.b) - shape.radiusMm;
    case 'cylinder':
      return cylinderSdf(p, shape.a, shape.b, shape.radiusMm);
    case 'sector': {
      const q = sub(p, shape.hingeMm);
      const d2 = sectorSdf2d(v3(q.x, 0, q.z), shape);
      const dy = Math.max(-q.y, q.y - shape.heightMm);
      return Math.hypot(Math.max(d2, 0), Math.max(dy, 0)) + Math.min(Math.max(d2, dy), 0);
    }
  }
}

/** 拆成凸片（tube → 各段 capsule） */
export function convexPieces(shape: CollisionShape): ConvexShape[] {
  if (shape.kind !== 'tube') return [shape];
  const out: ConvexShape[] = [];
  for (let i = 1; i < shape.points.length; i++) {
    out.push({ kind: 'capsule', a: shape.points[i - 1]!, b: shape.points[i]!, radiusMm: shape.radiusMm });
  }
  return out;
}

const INV_PHI = (Math.sqrt(5) - 1) / 2;

/** 凸函數 f(t), t∈[0,1] 的黃金分割極小值 */
function goldenMin(f: (t: number) => number): { t: number; v: number } {
  let lo = 0;
  let hi = 1;
  let x1 = hi - INV_PHI * (hi - lo);
  let x2 = lo + INV_PHI * (hi - lo);
  let f1 = f(x1);
  let f2 = f(x2);
  for (let i = 0; i < 60; i++) {
    if (f1 < f2) {
      hi = x2;
      x2 = x1;
      f2 = f1;
      x1 = hi - INV_PHI * (hi - lo);
      f1 = f(x1);
    } else {
      lo = x1;
      x1 = x2;
      f1 = f2;
      x2 = lo + INV_PHI * (hi - lo);
      f2 = f(x2);
    }
  }
  const cands = [0, 1, (lo + hi) / 2].map((t) => ({ t, v: f(t) }));
  return cands.reduce((a, b) => (b.v < a.v ? b : a));
}

export interface PieceDistance {
  /** 帶號表面距離（負＝穿透深度） */
  distanceMm: Mm;
  /** probe 上的最近點（軸線點；box 為表面附近取樣點） */
  pointMm: Vec3Mm;
}

function axisOf(s: ConvexShape): { a: Vec3Mm; b: Vec3Mm; r: Mm } | null {
  return s.kind === 'capsule' || s.kind === 'cylinder' ? { a: s.a, b: s.b, r: s.radiusMm } : null;
}

function boxBoxDistance(a: AabbMm, b: AabbMm): PieceDistance {
  const gx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x);
  const gy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y);
  const gz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z);
  const d = gx > 0 || gy > 0 || gz > 0 ? Math.hypot(Math.max(gx, 0), Math.max(gy, 0), Math.max(gz, 0)) : Math.max(gx, gy, gz);
  const ov = (amin: number, amax: number, bmin: number, bmax: number) => (Math.max(amin, bmin) + Math.min(amax, bmax)) / 2;
  return { distanceMm: d, pointMm: v3(ov(a.min.x, a.max.x, b.min.x, b.max.x), ov(a.min.y, a.max.y, b.min.y, b.max.y), ov(a.min.z, a.max.z, b.min.z, b.max.z)) };
}

/** box probe 對任意凸片：9³ 格點取樣（近似，誤差 ≤ 格距/2） */
function boxSampled(probe: AabbMm, solid: ConvexShape): PieceDistance {
  let best: PieceDistance | null = null;
  const N = 8;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= N; j++)
      for (let k = 0; k <= N; k++) {
        const p = v3(
          probe.min.x + ((probe.max.x - probe.min.x) * i) / N,
          probe.min.y + ((probe.max.y - probe.min.y) * j) / N,
          probe.min.z + ((probe.max.z - probe.min.z) * k) / N,
        );
        const d = sdf(solid, p);
        if (!best || d < best.distanceMm) best = { distanceMm: d, pointMm: p };
      }
  return best!;
}

/** 兩個凸片之間的帶號距離 */
export function pieceDistance(probe: ConvexShape, solid: ConvexShape): PieceDistance {
  const pa = axisOf(probe);
  const sa = axisOf(solid);
  if (pa && solid.kind === 'capsule') {
    const c = segmentSegmentClosest(pa.a, pa.b, solid.a, solid.b);
    return { distanceMm: c.distance - pa.r - solid.radiusMm, pointMm: c.c1 };
  }
  if (pa) {
    const m = goldenMin((t) => sdf(solid, lerp(pa.a, pa.b, t)));
    return { distanceMm: m.v - pa.r, pointMm: lerp(pa.a, pa.b, m.t) };
  }
  // probe 為 box 或 sector
  if (probe.kind === 'box' && solid.kind === 'box') return boxBoxDistance(probe.aabb, solid.aabb);
  if (sa) {
    const m = goldenMin((t) => sdf(probe, lerp(sa.a, sa.b, t)));
    return { distanceMm: m.v - sa.r, pointMm: lerp(sa.a, sa.b, m.t) };
  }
  if (probe.kind === 'box') return boxSampled(probe.aabb, solid);
  throw new Error(`Unsupported probe piece: ${probe.kind}`);
}

/** 兩形狀（可含 tube）之間的最小帶號距離 */
export function shapeDistance(probe: CollisionShape, solid: CollisionShape): PieceDistance {
  let best: PieceDistance | null = null;
  for (const p of convexPieces(probe)) {
    for (const s of convexPieces(solid)) {
      const d = pieceDistance(p, s);
      if (!best || d.distanceMm < best.distanceMm) best = d;
    }
  }
  if (!best) throw new Error('Empty collision shape');
  return best;
}

/** 形狀的 AABB（broad-phase 用） */
export function shapeAabb(shape: CollisionShape): AabbMm {
  const pts: Vec3Mm[] = [];
  let pad = 0;
  switch (shape.kind) {
    case 'box':
      return shape.aabb;
    case 'capsule':
    case 'cylinder':
      pts.push(shape.a, shape.b);
      pad = shape.radiusMm;
      break;
    case 'tube':
      pts.push(...shape.points);
      pad = shape.radiusMm;
      break;
    case 'sector':
      pts.push(shape.hingeMm, add(shape.hingeMm, v3(0, shape.heightMm, 0)));
      pad = shape.radiusMm;
      break;
  }
  const min = v3(Infinity, Infinity, Infinity);
  const max = v3(-Infinity, -Infinity, -Infinity);
  for (const p of pts) {
    min.x = Math.min(min.x, p.x - pad);
    min.y = Math.min(min.y, p.y - (shape.kind === 'sector' ? 0 : pad));
    min.z = Math.min(min.z, p.z - pad);
    max.x = Math.max(max.x, p.x + pad);
    max.y = Math.max(max.y, p.y + (shape.kind === 'sector' ? 0 : pad));
    max.z = Math.max(max.z, p.z + pad);
  }
  return { min, max };
}

export function aabbOverlap(a: AabbMm, b: AabbMm, padMm = 0): boolean {
  return (
    a.min.x - padMm <= b.max.x &&
    a.max.x + padMm >= b.min.x &&
    a.min.y - padMm <= b.max.y &&
    a.max.y + padMm >= b.min.y &&
    a.min.z - padMm <= b.max.z &&
    a.max.z + padMm >= b.min.z
  );
}

/** ClearanceVolume → 解析形狀 */
export function clearanceShape(vol: ClearanceVolume): ConvexShape {
  if (vol.kind === 'box') return { kind: 'box', aabb: vol.aabb };
  return {
    kind: 'sector',
    hingeMm: vol.hingeMm,
    radiusMm: vol.radiusMm,
    heightMm: vol.heightMm,
    closedDir: vol.closedDir,
    sweepDeg: vol.sweepDeg,
  };
}

