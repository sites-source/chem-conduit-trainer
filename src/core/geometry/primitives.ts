/**
 * [3D BIM Dev] 幾何基元（純 TS／three）。輸入一律 mm，輸出已乘 SCALE。
 * 曲線精度：管體圓周 16 段（含 0°/90°/180°/270° 頂點，邊界盒＝實徑）、彎弧 8 段（計畫書 §4.1）。
 */
import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Path,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SCALE } from '../../types';

export const RADIAL_SEGMENTS = 16;
export const ARC_SEGMENTS = 8;
export const EDGE_THRESHOLD_DEG = 30;

export const s = (mm: number): number => mm * SCALE;

/** 統一為 non-indexed、僅 position＋normal，方便合併 */
export function normalizeGeo(g: BufferGeometry): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) {
    if (name !== 'position' && name !== 'normal') out.deleteAttribute(name);
  }
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  out.clearGroups();
  return out;
}

/** 合併多個幾何（會先正規化）；空陣列回傳空幾何 */
export function mergeAll(list: readonly BufferGeometry[]): BufferGeometry {
  const valid = list.filter((g) => (g.getAttribute('position')?.count ?? 0) > 0).map(normalizeGeo);
  if (valid.length === 0) return new BufferGeometry();
  if (valid.length === 1) return valid[0] as BufferGeometry;
  const merged = mergeGeometries(valid, false);
  if (!merged) throw new Error('mergeGeometries failed');
  return merged;
}

/** 合併線段幾何（只保留 position） */
export function mergeLines(list: readonly BufferGeometry[]): BufferGeometry {
  const arrays: number[] = [];
  for (const g of list) {
    const src = g.index ? g.toNonIndexed() : g;
    const pos = src.getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) arrays.push(pos.getX(i), pos.getY(i), pos.getZ(i));
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(arrays, 3));
  return out;
}

/** 由 mm 線段端點（[x1,y1,z1,x2,y2,z2]…）建立線幾何 */
export function linesFromMm(segmentsMm: readonly number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(segmentsMm.map(s), 3));
  return g;
}

/** 由 mm 中心＋尺寸建立方塊（AABB） */
export function boxMm(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): BufferGeometry {
  const g = new BoxGeometry(s(maxX - minX), s(maxY - minY), s(maxZ - minZ));
  g.translate(s((minX + maxX) / 2), s((minY + maxY) / 2), s((minZ + maxZ) / 2));
  return normalizeGeo(g);
}

export interface Vec2Like {
  r: number;
  x: number;
}

/**
 * 繞 X 軸旋轉剖面（mm）。剖面為 (r, x) 折線，依「實體在左側」順序走訪（外表面 +x 方向）；
 * 每條邊獨立計算法向，轉角保持銳利（平塗風格）。
 */
export function revolveX(profileMm: readonly Vec2Like[], segments = RADIAL_SEGMENTS): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const cos: number[] = [];
  const sin: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    cos.push(i === segments ? 1 : Math.cos(a));
    sin.push(i === segments ? 0 : Math.sin(a));
  }
  const tmpA = new Vector3();
  const tmpB = new Vector3();
  const tmpN = new Vector3();
  for (let e = 0; e < profileMm.length - 1; e++) {
    const p0 = profileMm[e] as Vec2Like;
    const p1 = profileMm[e + 1] as Vec2Like;
    const dr = p1.r - p0.r;
    const dx = p1.x - p0.x;
    const len = Math.hypot(dr, dx);
    if (len === 0) continue;
    const nr = dx / len;
    const nx = -dr / len;
    for (let i = 0; i < segments; i++) {
      const c0 = cos[i] as number;
      const s0 = sin[i] as number;
      const c1 = cos[i + 1] as number;
      const s1 = sin[i + 1] as number;
      const v = [
        [s(p0.x), s(p0.r * c0), s(p0.r * s0), nx, nr * c0, nr * s0],
        [s(p1.x), s(p1.r * c0), s(p1.r * s0), nx, nr * c0, nr * s0],
        [s(p1.x), s(p1.r * c1), s(p1.r * s1), nx, nr * c1, nr * s1],
        [s(p0.x), s(p0.r * c1), s(p0.r * s1), nx, nr * c1, nr * s1],
      ] as const;
      for (const tri of [
        [0, 1, 2],
        [0, 2, 3],
      ] as const) {
        const a = v[tri[0]];
        const b = v[tri[1]];
        const c = v[tri[2]];
        // 退化三角形（r=0 的軸心點）略過
        tmpA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        tmpB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
        tmpN.crossVectors(tmpA, tmpB);
        if (tmpN.lengthSq() < 1e-20) continue;
        const flip = tmpN.x * a[3] + tmpN.y * a[4] + tmpN.z * a[5] < 0;
        const order = flip ? [a, c, b] : [a, b, c];
        for (const vv of order) {
          pos.push(vv[0], vv[1], vv[2]);
          nor.push(vv[3], vv[4], vv[5]);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}

/** 沿 X 的空心／實心圓管（x0→x1，mm）。ri=0 為實心 */
export function tubeX(ro: number, ri: number, x0: number, x1: number, segments = RADIAL_SEGMENTS): BufferGeometry {
  if (ri > 0) {
    return revolveX(
      [
        { r: ro, x: x0 },
        { r: ro, x: x1 },
        { r: ri, x: x1 },
        { r: ri, x: x0 },
        { r: ro, x: x0 },
      ],
      segments,
    );
  }
  return revolveX(
    [
      { r: 0, x: x0 },
      { r: ro, x: x0 },
      { r: ro, x: x1 },
      { r: 0, x: x1 },
    ],
    segments,
  );
}

/** 正六邊形（平邊在 ±v，角在 ±u），對邊 af */
export function hexShape(afMm: number): Shape {
  const R = afMm / Math.sqrt(3);
  const shape = new Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const u = s(R * Math.cos(a));
    const v = s(R * Math.sin(a));
    if (i === 0) shape.moveTo(u, v);
    else shape.lineTo(u, v);
  }
  shape.closePath();
  return shape;
}

export function circleShape(rMm: number, cx = 0, cy = 0): Shape {
  const shape = new Shape();
  shape.absarc(s(cx), s(cy), s(rMm), 0, Math.PI * 2, false);
  return shape;
}

export function circlePath(rMm: number, cx = 0, cy = 0): Path {
  const p = new Path();
  p.absarc(s(cx), s(cy), s(rMm), 0, Math.PI * 2, true);
  return p;
}

/**
 * 擠出 2D 剖面。剖面座標 (u, v) 已換算單位；
 * axis='x'：u→Z、v→Y、擠出方向→+X，範圍 x0..x1（mm）。
 * axis='z'：u→X、v→Y、擠出方向→+Z。
 */
export function extrude(shapes: Shape | Shape[], axis: 'x' | 'z', from: number, to: number): BufferGeometry {
  const g = new ExtrudeGeometry(shapes, { depth: s(to - from), bevelEnabled: false, curveSegments: RADIAL_SEGMENTS / 4 });
  if (axis === 'x') {
    // (u, v, w) → (w, v, u)：u→Z、v→Y、擠出→X（鏡像矩陣，下方以 flipWinding 校正繞向）
    g.applyMatrix4(new Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    g.translate(s(from), 0, 0);
  } else {
    g.translate(0, 0, s(from));
  }
  const out = normalizeGeo(g);
  if (axis === 'x') flipWinding(out);
  return out;
}

/** 反轉三角形繞向並翻轉法向 */
export function flipWinding(g: BufferGeometry): void {
  const pos = g.getAttribute('position') as BufferAttribute;
  const nor = g.getAttribute('normal') as BufferAttribute;
  for (let i = 0; i < pos.count; i += 3) {
    for (const attr of [pos, nor]) {
      const x = attr.getX(i + 1);
      const y = attr.getY(i + 1);
      const z = attr.getZ(i + 1);
      attr.setXYZ(i + 1, attr.getX(i + 2), attr.getY(i + 2), attr.getZ(i + 2));
      attr.setXYZ(i + 2, x, y, z);
    }
  }
}

/** 零厚度平面（板厚未載的薄板金具）；輸入為該平面上的 2D 形狀與 4×4 擺放矩陣 */
export function sheet(shape: Shape, placement: Matrix4): BufferGeometry {
  const g = new ShapeGeometry(shape, RADIAL_SEGMENTS / 4);
  g.applyMatrix4(placement);
  return normalizeGeo(g);
}

/** 矩形 Shape（mm → 單位），左下角 (u0,v0) */
export function rectShape(u0: number, v0: number, u1: number, v1: number): Shape {
  const sh = new Shape();
  sh.moveTo(s(u0), s(v0));
  sh.lineTo(s(u1), s(v0));
  sh.lineTo(s(u1), s(v1));
  sh.lineTo(s(u0), s(v1));
  sh.closePath();
  return sh;
}

export interface PathPoint {
  /** mm */
  p: Vector3;
  /** 單位切向 */
  t: Vector3;
}

/**
 * 沿中心線掃掠圓管（mm 輸入）。使用平行移動標架；ri>0 時有內壁與兩端環面。
 * 回傳 { geometry, endNormal } 讓下一段沿用相同標架、避免扭轉。
 */
export function sweepTube(
  path: readonly PathPoint[],
  ro: number,
  ri: number,
  startNormal?: Vector3,
  segments = RADIAL_SEGMENTS,
): { geometry: BufferGeometry; endNormal: Vector3 } {
  const first = path[0];
  if (!first || path.length < 2) return { geometry: new BufferGeometry(), endNormal: startNormal ?? new Vector3(0, 1, 0) };
  let n = startNormal ? startNormal.clone() : anyPerpendicular(first.t);
  const rings: { c: Vector3; n: Vector3; b: Vector3; t: Vector3 }[] = [];
  let prevT = first.t.clone();
  const q = new Quaternion();
  for (const pt of path) {
    q.setFromUnitVectors(prevT, pt.t);
    n = n.clone().applyQuaternion(q);
    // 數值漂移校正：n ⟂ t
    n.sub(pt.t.clone().multiplyScalar(n.dot(pt.t))).normalize();
    const b = new Vector3().crossVectors(pt.t, n).normalize();
    rings.push({ c: pt.p, n: n.clone(), b, t: pt.t.clone() });
    prevT = pt.t.clone();
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const ringPoint = (ring: (typeof rings)[number], r: number, i: number) => {
    const a = (i / segments) * Math.PI * 2;
    const c = i % segments === 0 ? 1 : Math.cos(a);
    const sn = i % segments === 0 ? 0 : Math.sin(a);
    const dir = ring.n.clone().multiplyScalar(c).add(ring.b.clone().multiplyScalar(sn));
    return { p: ring.c.clone().add(dir.clone().multiplyScalar(r)), d: dir };
  };
  const pushTri = (a: Vector3, b: Vector3, c: Vector3, na: Vector3, nb: Vector3, nc: Vector3) => {
    const cross = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
    if (cross.lengthSq() < 1e-12) return;
    const avg = na.clone().add(nb).add(nc);
    const verts: [Vector3, Vector3][] =
      cross.dot(avg) < 0
        ? [
            [a, na],
            [c, nc],
            [b, nb],
          ]
        : [
            [a, na],
            [b, nb],
            [c, nc],
          ];
    for (const [p, nn] of verts) {
      pos.push(s(p.x), s(p.y), s(p.z));
      nor.push(nn.x, nn.y, nn.z);
    }
  };
  const surface = (r: number, inward: boolean) => {
    for (let k = 0; k < rings.length - 1; k++) {
      const r0 = rings[k] as (typeof rings)[number];
      const r1 = rings[k + 1] as (typeof rings)[number];
      for (let i = 0; i < segments; i++) {
        const a0 = ringPoint(r0, r, i);
        const a1 = ringPoint(r0, r, i + 1);
        const b0 = ringPoint(r1, r, i);
        const b1 = ringPoint(r1, r, i + 1);
        const f = inward ? -1 : 1;
        const n00 = a0.d.clone().multiplyScalar(f);
        const n01 = a1.d.clone().multiplyScalar(f);
        const n10 = b0.d.clone().multiplyScalar(f);
        const n11 = b1.d.clone().multiplyScalar(f);
        pushTri(a0.p, b0.p, b1.p, n00, n10, n11);
        pushTri(a0.p, b1.p, a1.p, n00, n11, n01);
      }
    }
  };
  surface(ro, false);
  if (ri > 0) surface(ri, true);
  // 端面
  for (const [ring, sign] of [
    [rings[0], -1],
    [rings[rings.length - 1], 1],
  ] as const) {
    if (!ring) continue;
    const nn = ring.t.clone().multiplyScalar(sign);
    for (let i = 0; i < segments; i++) {
      const o0 = ringPoint(ring, ro, i).p;
      const o1 = ringPoint(ring, ro, i + 1).p;
      if (ri > 0) {
        const i0 = ringPoint(ring, ri, i).p;
        const i1 = ringPoint(ring, ri, i + 1).p;
        pushTri(o0, o1, i1, nn, nn, nn);
        pushTri(o0, i1, i0, nn, nn, nn);
      } else {
        pushTri(ring.c, o0, o1, nn, nn, nn);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  const last = rings[rings.length - 1];
  return { geometry: g, endNormal: last ? last.n.clone() : n };
}

export function anyPerpendicular(t: Vector3): Vector3 {
  const ref = Math.abs(t.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  return ref.sub(t.clone().multiplyScalar(ref.dot(t))).normalize();
}

/** 圓弧中心線取樣（mm）：起點 p、切向 t、彎向 toward（⟂ t）、半徑 R、角度 deg */
export function arcPath(p: Vector3, t: Vector3, toward: Vector3, R: number, deg: number, segments = ARC_SEGMENTS): PathPoint[] {
  const out: PathPoint[] = [];
  const th = (deg * Math.PI) / 180;
  for (let i = 0; i <= segments; i++) {
    const a = (th * i) / segments;
    const pt = p
      .clone()
      .add(t.clone().multiplyScalar(R * Math.sin(a)))
      .add(toward.clone().multiplyScalar(R * (1 - Math.cos(a))));
    const tan = t
      .clone()
      .multiplyScalar(Math.cos(a))
      .add(toward.clone().multiplyScalar(Math.sin(a)))
      .normalize();
    out.push({ p: pt, t: tan });
  }
  return out;
}

export function edgesOf(g: BufferGeometry, thresholdDeg = EDGE_THRESHOLD_DEG): BufferGeometry {
  return new EdgesGeometry(g, thresholdDeg);
}

/** 圓形線圈（孔位標示），平面由兩個單位向量 u、v 決定（mm） */
export function circleLineMm(c: Vector3, u: Vector3, v: Vector3, r: number, segments = RADIAL_SEGMENTS): number[] {
  const out: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0 = c.clone().add(u.clone().multiplyScalar(r * Math.cos(a0))).add(v.clone().multiplyScalar(r * Math.sin(a0)));
    const p1 = c.clone().add(u.clone().multiplyScalar(r * Math.cos(a1))).add(v.clone().multiplyScalar(r * Math.sin(a1)));
    out.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  }
  return out;
}

/** 計算 PartGeometry 的世界邊界盒（含 instances 與 lines），單位為 three unit */
export function boundsOf(pieces: readonly { geometry: BufferGeometry; instances?: readonly Matrix4[] }[], lines?: BufferGeometry): Box3 {
  const box = new Box3();
  const tmp = new Box3();
  for (const p of pieces) {
    p.geometry.computeBoundingBox();
    const bb = p.geometry.boundingBox;
    if (!bb || bb.isEmpty()) continue;
    if (p.instances && p.instances.length > 0) {
      for (const m of p.instances) box.union(tmp.copy(bb).applyMatrix4(m));
    } else box.union(bb);
  }
  if (lines) {
    lines.computeBoundingBox();
    if (lines.boundingBox && !lines.boundingBox.isEmpty()) box.union(lines.boundingBox);
  }
  return box;
}
