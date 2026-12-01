/**
 * T3-2 吸附引擎（純 TS）：端口矩陣對位、X/Y/Z 鎖軸、XY/XZ/YZ 工作平面投影、QR 線槽自動扣件。
 *
 * 矩陣慣例：Mat3 為 row-major 9 元素；Mat4 為 column-major 16 元素（與 three.js Matrix4.elements 相同）。
 * 歐拉角：XYZ 順序（度），與 PlacedPart.rotationDeg 及 three.js Euler('XYZ') 相同。
 */
import { PARTS, getConduit, getPart } from '../../data/catalog';
import type {
  ConduitRun,
  ConduitSizeId,
  Dir3,
  EquipmentPlacement,
  Mm,
  PortFrame,
  SceneConfig,
  Vec3Mm,
} from '../../types';
import { traceRun } from '../bending';
import { add, clamp, cross, deg2rad, dist, dot, lerp, norm, rad2deg, scale, sub, v3 } from '../bending/vec';

export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

// ───────────────────────── 矩陣工具 ─────────────────────────

/** 以三個列（世界座標中的基底向量為欄）組成旋轉矩陣：R = [c0 c1 c2] */
function fromColumns(c0: Dir3, c1: Dir3, c2: Dir3): Mat3 {
  return [c0.x, c1.x, c2.x, c0.y, c1.y, c2.y, c0.z, c1.z, c2.z];
}

export function mat3Mul(a: Mat3, b: Mat3): Mat3 {
  const r: number[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r.push(a[i * 3]! * b[j]! + a[i * 3 + 1]! * b[3 + j]! + a[i * 3 + 2]! * b[6 + j]!);
  return r as unknown as Mat3;
}

export function mat3Transpose(a: Mat3): Mat3 {
  return [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
}

export function mat3Apply(m: Mat3, v: Vec3Mm | Dir3): Vec3Mm {
  return {
    x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
    y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
    z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
  };
}

/** 歐拉角 XYZ（度）→ 旋轉矩陣（R = Rx·Ry·Rz，與 three.js 相同） */
export function eulerXYZToMat3(e: Vec3Mm): Mat3 {
  const a = Math.cos(deg2rad(e.x));
  const b = Math.sin(deg2rad(e.x));
  const c = Math.cos(deg2rad(e.y));
  const d = Math.sin(deg2rad(e.y));
  const ee = Math.cos(deg2rad(e.z));
  const f = Math.sin(deg2rad(e.z));
  const ae = a * ee;
  const af = a * f;
  const be = b * ee;
  const bf = b * f;
  return [c * ee, -c * f, d, af + be * d, ae - bf * d, -b * c, bf - ae * d, be + af * d, a * c];
}

/** 旋轉矩陣 → 歐拉角 XYZ（度），three.js Euler.setFromRotationMatrix 同式 */
export function mat3ToEulerXYZ(m: Mat3): Vec3Mm {
  const y = Math.asin(clamp(m[2], -1, 1));
  let x: number;
  let z: number;
  if (Math.abs(m[2]) < 0.9999999) {
    x = Math.atan2(-m[5], m[8]);
    z = Math.atan2(-m[1], m[0]);
  } else {
    x = Math.atan2(m[7], m[4]);
    z = 0;
  }
  return { x: rad2deg(x), y: rad2deg(y), z: rad2deg(z) };
}

/** 對 normal 做 Gram-Schmidt，回傳與 normal 正交的單位 up */
export function orthonormalUp(normal: Dir3, up: Dir3): Dir3 {
  const n = norm(normal);
  return norm(sub(up, scale(n, dot(up, n))));
}

/** 端口局部基底：欄 = [normal, up, normal×up] */
function portBasis(f: Pick<PortFrame, 'normal' | 'up'>): Mat3 {
  const n = norm(f.normal);
  const u = orthonormalUp(n, f.up);
  return fromColumns(n, u, cross(n, u));
}

// ───────────────────────── 端口對位 ─────────────────────────

export interface RigidTransform {
  rotation: Mat3;
  translationMm: Vec3Mm;
}

export interface PortAlignment extends RigidTransform {
  /** 4×4 column-major（three.js Matrix4.elements） */
  matrix: number[];
  /** 歐拉角 XYZ（度）→ PlacedPart.rotationDeg */
  rotationDeg: Vec3Mm;
  /** 物件原點的新世界位置（＝translation）→ PlacedPart.positionMm */
  positionMm: Vec3Mm;
  /** 對位後端口位置誤差（mm），驗收 < 0.01 */
  errorMm: Mm;
}

export function applyTransform(t: RigidTransform, p: Vec3Mm): Vec3Mm {
  return add(mat3Apply(t.rotation, p), t.translationMm);
}

export function transformPortFrame(t: RigidTransform, f: PortFrame): PortFrame {
  return {
    ...f,
    positionMm: applyTransform(t, f.positionMm),
    normal: mat3Apply(t.rotation, f.normal),
    up: mat3Apply(t.rotation, f.up),
  };
}

/**
 * 端口對端口：求出移動物件的剛體變換，使其端口（物件局部座標）與目標端口（世界座標）
 * 位置重合、A.normal = −B.normal、A.up = B.up。
 */
export function alignPortToPort(moving: PortFrame, target: PortFrame): PortAlignment {
  const bm = portBasis(moving);
  const tn = scale(norm(target.normal), -1);
  const tu = orthonormalUp(tn, target.up);
  const bt = fromColumns(tn, tu, cross(tn, tu));
  const rotation = mat3Mul(bt, mat3Transpose(bm));
  const translationMm = sub(target.positionMm, mat3Apply(rotation, moving.positionMm));
  const t: RigidTransform = { rotation, translationMm };
  const r = rotation;
  const matrix = [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, translationMm.x, translationMm.y, translationMm.z, 1];
  return {
    rotation,
    translationMm,
    matrix,
    rotationDeg: mat3ToEulerXYZ(rotation),
    positionMm: translationMm,
    errorMm: dist(applyTransform(t, moving.positionMm), target.positionMm),
  };
}

export interface PortFrameError {
  positionErrorMm: Mm;
  /** |A.normal + B.normal|（反向對齊時為 0） */
  normalError: number;
  /** |A.up − B.up| */
  upError: number;
}

export function portFrameError(a: PortFrame, b: PortFrame): PortFrameError {
  return {
    positionErrorMm: dist(a.positionMm, b.positionMm),
    normalError: dist(norm(a.normal), scale(norm(b.normal), -1)),
    upError: dist(orthonormalUp(a.normal, a.up), orthonormalUp(b.normal, b.up)),
  };
}

/** 端口可否相接：管徑相同（或任一未指定）、系統相同（或 ANY） */
export function portsCompatible(a: PortFrame, b: PortFrame): boolean {
  const sizeOk = !a.nominalSize || !b.nominalSize || a.nominalSize === b.nominalSize;
  const sa = a.system ?? 'ANY';
  const sb = b.system ?? 'ANY';
  return sizeOk && (sa === 'ANY' || sb === 'ANY' || sa === sb);
}

/** 繞 +Y 旋轉（度，右手）的向量 */
export function rotateY(v: Vec3Mm | Dir3, deg: number): Vec3Mm {
  const c = Math.cos(deg2rad(deg));
  const s = Math.sin(deg2rad(deg));
  return { x: c * v.x + s * v.z, y: v.y, z: -s * v.x + c * v.z };
}

/** 機台局部端口 → 世界端口（EquipmentPlacement：原點＋繞 Y 旋轉） */
export function portToWorld(port: PortFrame, placement: EquipmentPlacement): PortFrame {
  return {
    ...port,
    id: `${placement.instanceId}/${port.id}`,
    positionMm: add(placement.originMm, rotateY(port.positionMm, placement.rotationYDeg)),
    normal: rotateY(port.normal, placement.rotationYDeg),
    up: rotateY(port.up, placement.rotationYDeg),
  };
}

// ───────────────────────── 鎖軸與工作平面 ─────────────────────────

export type AxisLock = 'none' | 'x' | 'y' | 'z';
export type Workplane = 'XY' | 'XZ' | 'YZ';

/** 鎖軸：自 origin 出發只允許沿指定軸移動到 target 對應分量 */
export function lockAxis(origin: Vec3Mm, target: Vec3Mm, axis: AxisLock): Vec3Mm {
  if (axis === 'none') return { ...target };
  return { ...origin, [axis]: target[axis] };
}

export function workplaneNormal(plane: Workplane): Dir3 {
  return plane === 'XY' ? v3(0, 0, 1) : plane === 'XZ' ? v3(0, 1, 0) : v3(1, 0, 0);
}

/** 將點投影到通過 anchor 的工作平面（固定平面法向分量＝anchor） */
export function projectToWorkplane(point: Vec3Mm, plane: Workplane, anchor: Vec3Mm): Vec3Mm {
  const n = workplaneNormal(plane);
  return sub(point, scale(n, dot(sub(point, anchor), n)));
}

/** 將方向投影到工作平面並單位化；與平面垂直時拋錯 */
export function projectDirToWorkplane(dir: Dir3, plane: Workplane): Dir3 {
  const n = workplaneNormal(plane);
  return norm(sub(dir, scale(n, dot(dir, n))));
}

/** 點是否位於工作平面上（容差 mm） */
export function isOnWorkplane(point: Vec3Mm, plane: Workplane, anchor: Vec3Mm, tolMm = 0.01): boolean {
  return Math.abs(dot(sub(point, anchor), workplaneNormal(plane))) <= tolMm;
}

// ───────────────────────── QR 線槽自動扣件 ─────────────────────────

/** 計畫書 §4.3：EMT 靠近 QR 親桁 < 80mm 進入吸附熱區（UI 吸附容差，非法規值） */
export const RACK_SNAP_ZONE_MM = 80;

export type RackRef = NonNullable<SceneConfig['cableRack']>;
export type RackSide = 'top' | 'bottom';

export interface RackConduitInput {
  points: readonly Vec3Mm[];
  size: ConduitSizeId;
  uid?: string;
}

export interface RackClampPlacement {
  side: RackSide;
  /** 夾持親桁外側面 Z */
  railZMm: Mm;
  /** 親桁朝外法向（±Z） */
  railOutward: Dir3;
  orientation: 'horizontal' | 'vertical';
  bracket: { partId: string; positionMm: Vec3Mm; rotationDeg: Vec3Mm; practiceNote?: string };
  /** パイラッククリップ：位置＝管中心線上的接觸點；局部 +Z＝管軸 */
  clip: { partId: string; positionMm: Vec3Mm; rotationDeg: Vec3Mm; axisDir: Dir3 };
  /** 管中心線上最接近親桁之點 */
  contactMm: Vec3Mm;
  /** 管外表面到親桁的距離（mm） */
  surfaceGapMm: Mm;
}

export interface RackClampOptions {
  snapZoneMm?: Mm;
  /** 沿管取樣步長（mm），預設 5 */
  stepMm?: Mm;
}

interface Box {
  min: Vec3Mm;
  max: Vec3Mm;
}

export function pointBoxDistance(p: Vec3Mm, b: Box): Mm {
  const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x);
  const dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y);
  const dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
  return Math.hypot(dx, dy, dz);
}

/** 將局部 +Z 對齊到 axis 的歐拉角（up 提示優先 +Y，軸為垂直時改用 +X） */
export function eulerAligningZ(axis: Dir3): Vec3Mm {
  const z = norm(axis);
  const hint = Math.abs(z.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0);
  const x = norm(cross(hint, z));
  const y = cross(z, x);
  return mat3ToEulerXYZ(fromColumns(x, y, z));
}

function rackGeometry(rack: RackRef) {
  const part = getPart(rack.partId);
  if (part.kind !== 'cable-rack') throw new Error(`${rack.partId} is not a cable rack`);
  const width = part.dims.widthMm!;
  const h = part.dims.sideRailHeightMm!;
  const t = part.dims.sideRailThicknessMm!;
  const zTo = rack.zFromMm + width;
  const rails = [
    { railZ: rack.zFromMm, outward: v3(0, 0, -1), box: { min: v3(rack.xFromMm, rack.bottomYMm, rack.zFromMm), max: v3(rack.xToMm, rack.bottomYMm + h, rack.zFromMm + t) } },
    { railZ: zTo, outward: v3(0, 0, 1), box: { min: v3(rack.xFromMm, rack.bottomYMm, zTo - t), max: v3(rack.xToMm, rack.bottomYMm + h, zTo) } },
  ];
  return { rails, railHeightMm: h };
}

function findPart(kind: string, size: ConduitSizeId, model?: string) {
  return PARTS.find((p) => p.kind === kind && p.sizes.includes(size) && (model === undefined || p.model === model));
}

/**
 * EMT 管靠近 QR 親桁（外表面距 ≤ 吸附熱區）時，回傳指定側的支持金具＋パイラッククリップ配置。
 * - top：水平管 QRPS1、垂直管 QRPV1（ネグロス官方）
 * - bottom：K10L（Gate 1 R5 公司實務作法，非原廠應用例）
 * 切換 side 時重新呼叫即可重算。非 EMT 管（QR 線槽僅配 EMT）回傳空陣列。
 */
export function autoRackClamp(
  conduit: ConduitRun | RackConduitInput,
  rack: RackRef,
  side: RackSide,
  opts: RackClampOptions = {},
): RackClampPlacement[] {
  const points = 'type' in conduit ? traceRun(conduit).points : conduit.points;
  const size = conduit.size;
  const spec = getConduit(size);
  if (spec.system !== 'EMT' || points.length < 2) return [];
  const zone = opts.snapZoneMm ?? RACK_SNAP_ZONE_MM;
  const step = opts.stepMm ?? 5;
  const r = spec.odMm / 2;
  const { rails, railHeightMm } = rackGeometry(rack);
  const out: RackClampPlacement[] = [];

  for (const rail of rails) {
    let best: { gap: number; p: Vec3Mm; tangent: Dir3 } | null = null;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const l = dist(a, b);
      if (l < 1e-9) continue;
      const n = Math.max(1, Math.ceil(l / step));
      for (let k = 0; k <= n; k++) {
        const p = lerp(a, b, k / n);
        const gap = pointBoxDistance(p, rail.box) - r;
        if (!best || gap < best.gap) best = { gap, p, tangent: norm(sub(b, a)) };
      }
    }
    if (!best || best.gap > zone) continue;

    const vertical = Math.abs(best.tangent.y) >= Math.SQRT1_2;
    const bracketModel = side === 'bottom' ? 'K10L' : vertical ? 'QRPV1' : 'QRPS1';
    const bracketPart = findPart('rack-conduit-bracket', size, bracketModel);
    const clipPart = findPart('pipe-rack-clip', size);
    /* v8 ignore next */
    if (!bracketPart || !clipPart) throw new Error(`No rack clamp parts for ${size}`);
    const yaw = rail.outward.z > 0 ? 0 : 180;
    const bracket: RackClampPlacement['bracket'] = {
      partId: bracketPart.id,
      positionMm: v3(clamp(best.p.x, rack.xFromMm, rack.xToMm), rack.bottomYMm + (side === 'top' ? railHeightMm : 0), rail.railZ),
      rotationDeg: v3(side === 'top' ? 0 : 180, yaw, 0),
    };
    if (bracketPart.practiceNote) bracket.practiceNote = bracketPart.practiceNote;
    out.push({
      side,
      railZMm: rail.railZ,
      railOutward: rail.outward,
      orientation: vertical ? 'vertical' : 'horizontal',
      bracket,
      clip: { partId: clipPart.id, positionMm: best.p, rotationDeg: eulerAligningZ(best.tangent), axisDir: best.tangent },
      contactMm: best.p,
      surfaceGapMm: Math.max(0, best.gap),
    });
  }
  return out;
}
