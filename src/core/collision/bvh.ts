/**
 * three-mesh-bvh 硬碰撞世界（mm 空間，未套 SCALE）。
 * 偵測：BVH 三角形相交（intersectsGeometry）＋解析 SDF（處理完全包含、算穿透深度與接觸點）。
 * 本檔只用 three 核心幾何，無 React／UI。
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { AabbMm, Mm, Vec3Mm } from '../../types';
import { add, cross, dist, dot, norm, scale, sub, v3 } from '../bending/vec';
import { aabbOverlap, type CollisionShape, shapeAabb, shapeDistance } from './shapes';

export interface CollisionSolid {
  id: string;
  shape: CollisionShape;
  /** 顯示用名稱 */
  label?: string;
  /** 所屬實體 uid（例：管路 uid、機台 instanceId） */
  ownerUid?: string;
}

export interface GeometryOptions {
  /** 管體圓周段數（CLAUDE.md §2：12–16），預設 16 */
  radialSegments?: number;
}

function dedupe(points: readonly Vec3Mm[]): Vec3Mm[] {
  const out: Vec3Mm[] = [];
  for (const p of points) if (out.length === 0 || dist(out[out.length - 1]!, p) > 1e-6) out.push(p);
  return out;
}

/** 沿折線掃掠的封閉管體（平行傳遞座標框，兩端封口） */
export function buildTubeGeometry(points: readonly Vec3Mm[], radiusMm: Mm, radialSegments = 16): BufferGeometry {
  const pts = dedupe(points);
  if (pts.length < 2) throw new RangeError('Tube needs at least 2 distinct points');
  const n = radialSegments;
  const pos: number[] = [];
  const idx: number[] = [];
  const t0 = norm(sub(pts[1]!, pts[0]!));
  let normal = norm(cross(t0, Math.abs(t0.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)]!;
    const next = pts[Math.min(pts.length - 1, i + 1)]!;
    const t = norm(sub(next, prev));
    normal = norm(sub(normal, scale(t, dot(normal, t))));
    const bin = cross(t, normal);
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * j) / n;
      const p = add(pts[i]!, add(scale(normal, radiusMm * Math.cos(a)), scale(bin, radiusMm * Math.sin(a))));
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      const c = (i + 1) * n + ((j + 1) % n);
      const d = (i + 1) * n + j;
      idx.push(a, d, b, b, d, c);
    }
  }
  // 封口
  for (const [ring, centre, flip] of [
    [0, pts[0]!, true],
    [pts.length - 1, pts[pts.length - 1]!, false],
  ] as const) {
    const ci = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    for (let j = 0; j < n; j++) {
      const a = ring * n + j;
      const b = ring * n + ((j + 1) % n);
      if (flip) idx.push(ci, b, a);
      else idx.push(ci, a, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}

function buildCylinder(a: Vec3Mm, b: Vec3Mm, r: Mm, n: number): BufferGeometry {
  const axis = sub(b, a);
  const h = Math.hypot(axis.x, axis.y, axis.z);
  const g = new CylinderGeometry(r, r, h, n);
  const u = norm(axis);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(u.x, u.y, u.z)));
  const m = scale(add(a, b), 0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 解析形狀 → BufferGeometry（mm）。開門扇區屬軟淨空，不建 BVH。 */
export function buildShapeGeometry(shape: CollisionShape, opts: GeometryOptions = {}): BufferGeometry {
  const n = opts.radialSegments ?? 16;
  switch (shape.kind) {
    case 'box': {
      const { min, max } = shape.aabb;
      const g = new BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z);
      g.translate((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
      return g;
    }
    case 'cylinder':
      return buildCylinder(shape.a, shape.b, shape.radiusMm, n);
    case 'capsule':
      return buildTubeGeometry([shape.a, shape.b], shape.radiusMm, n);
    case 'tube':
      return buildTubeGeometry(shape.points, shape.radiusMm, n);
    case 'sector':
      throw new Error('Door-swing sectors are soft clearance volumes; use checkClearanceVolume');
  }
}

export interface HardContact {
  solidId: string;
  label?: string;
  ownerUid?: string;
  /** 穿透深度（mm，≥ 0） */
  penetrationMm: Mm;
  /** 接觸點（probe 中心線上最深點） */
  contactMm: Vec3Mm;
  /** BVH 三角形相交結果（網格層判定；穿透與否以解析 SDF 深度 > 容差為準，避免相貼誤判） */
  bvhIntersects: boolean;
}

export interface HardCheckOptions {
  /** 忽略的 solid id 或 ownerUid（例：管路自身、相接的機台） */
  ignore?: readonly string[];
  /** 數值接觸容差（mm），預設 0.5；表面相貼不算穿透 */
  toleranceMm?: Mm;
}

interface Entry {
  solid: CollisionSolid;
  aabb: AabbMm;
  bvh: MeshBVH;
}

const IDENTITY = new Matrix4();

export class CollisionWorld {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly opts: GeometryOptions = {}) {}

  get size(): number {
    return this.entries.size;
  }

  add(solid: CollisionSolid): void {
    const geometry = buildShapeGeometry(solid.shape, this.opts);
    this.entries.set(solid.id, { solid, aabb: shapeAabb(solid.shape), bvh: new MeshBVH(geometry) });
  }

  addAll(solids: readonly CollisionSolid[]): void {
    for (const s of solids) this.add(s);
  }

  remove(id: string): boolean {
    return this.entries.delete(id);
  }

  clear(): void {
    this.entries.clear();
  }

  /** 硬碰撞：probe 與全部既有剛體；回傳依穿透深度遞減排序 */
  checkHard(probe: CollisionSolid | CollisionShape, opts: HardCheckOptions = {}): HardContact[] {
    const shape = 'shape' in probe ? probe.shape : probe;
    const ignore = new Set(opts.ignore ?? []);
    if ('shape' in probe) ignore.add(probe.id);
    const tol = opts.toleranceMm ?? 0.5;
    const pAabb = shapeAabb(shape);
    const pGeom = buildShapeGeometry(shape, this.opts);
    const out: HardContact[] = [];
    for (const { solid, aabb, bvh } of this.entries.values()) {
      if (ignore.has(solid.id) || (solid.ownerUid !== undefined && ignore.has(solid.ownerUid))) continue;
      if (!aabbOverlap(pAabb, aabb, tol)) continue;
      const bvhHit = bvh.intersectsGeometry(pGeom, IDENTITY);
      const d = shapeDistance(shape, solid.shape);
      if (d.distanceMm < -tol) {
        const c: HardContact = { solidId: solid.id, penetrationMm: Math.max(0, -d.distanceMm), contactMm: d.pointMm, bvhIntersects: bvhHit };
        if (solid.label !== undefined) c.label = solid.label;
        if (solid.ownerUid !== undefined) c.ownerUid = solid.ownerUid;
        out.push(c);
      }
    }
    return out.sort((a, b) => b.penetrationMm - a.penetrationMm);
  }

  /** BVH 網格表面距離（多邊形近似，供交叉驗證；未知 id 回傳 null） */
  meshSurfaceDistance(probe: CollisionShape, solidId: string): Mm | null {
    const e = this.entries.get(solidId);
    if (!e) return null;
    const hit = e.bvh.closestPointToGeometry(buildShapeGeometry(probe, this.opts), IDENTITY);
    return hit ? hit.distance : null;
  }
}
