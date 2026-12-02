/**
 * 關卡參考解答的建構小工具（Orchestrator）。
 * 座標慣例與幾何建構器一致：
 * - C 型鋼（D1）：局部 X＝長度方向、開口朝局部 +Y、背面局部 Y=0、寬度沿局部 Z。
 * - DC 管夾：基面局部 Y=0（貼 C 型鋼開口面）、管軸局部 X；管中心在基面上方 OD/2。
 * - 管上配件（密封接頭、接頭、ニップル、ユニオン、護口）：管軸局部 X，置中。
 * - STH-1：長邊 X、短邊 Z、底面 Y=0、蓋朝局部 +Y。
 */
import { mat3ToEulerXYZ, type Mat3 } from '../../core/snapping';
import type { ConduitRun, ConduitSizeId, Dir3, PlacedPart, RunSegment, Vec3Mm } from '../../types';

export const v = (x: number, y: number, z: number): Vec3Mm => ({ x, y, z });
export const X: Dir3 = v(1, 0, 0);
export const Y: Dir3 = v(0, 1, 0);
export const Z: Dir3 = v(0, 0, 1);
export const neg = (d: Dir3): Dir3 => v(-d.x, -d.y, -d.z);
const cross = (a: Dir3, b: Dir3): Dir3 => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** 局部 X→ax、局部 Y→ay 的歐拉角（度，XYZ） */
export function frameEuler(ax: Dir3, ay: Dir3): Vec3Mm {
  const az = cross(ax, ay);
  const m: Mat3 = [ax.x, ay.x, az.x, ax.y, ay.y, az.y, ax.z, ay.z, az.z];
  const e = mat3ToEulerXYZ(m);
  return v(round(e.x) + 0, round(e.y) + 0, round(e.z) + 0);
}

/** 任一與 a 垂直的方向（優先 +Y，a 為垂直時用 +Z） */
function perp(a: Dir3): Dir3 {
  return Math.abs(a.y) > 0.9 ? Z : Y;
}

export function part(uid: string, partId: string, positionMm: Vec3Mm, rotationDeg: Vec3Mm = v(0, 0, 0), extra: Partial<PlacedPart> = {}): PlacedPart {
  return { type: 'part', uid, partId, positionMm, rotationDeg, ...extra };
}

/** 管上配件：中心在管中心線上、局部 X 沿管軸 */
export function inline(uid: string, partId: string, centre: Vec3Mm, axis: Dir3, extra: Partial<PlacedPart> = {}): PlacedPart {
  return part(uid, partId, centre, frameEuler(axis, perp(axis)), extra);
}

/**
 * 直立 C 型鋼柱：沿 +Y，開口朝 facing（±X 或 ±Z），背面位於 backMm 平面。
 * centre：柱寬中心線的 X 或 Z（與 facing 垂直的那一軸）。
 */
export function post(uid: string, partId: string, opts: { along: 'x' | 'z'; centre: number; back: number; facing: Dir3; y0: number; y1: number }): PlacedPart {
  const L = opts.y1 - opts.y0;
  const p = opts.along === 'x' ? v(opts.centre, (opts.y0 + opts.y1) / 2, opts.back) : v(opts.back, (opts.y0 + opts.y1) / 2, opts.centre);
  return part(uid, partId, p, frameEuler(Y, opts.facing), { lengthMm: L });
}

/** DC 管夾：基面在 C 型鋼開口面上（管中心沿 facing 反方向退 OD/2），局部 X 沿管軸、局部 Y＝facing */
export function channelClamp(uid: string, partId: string, pipeCentre: Vec3Mm, pipeAxis: Dir3, facing: Dir3, odMm: number): PlacedPart {
  const base = v(pipeCentre.x - (facing.x * odMm) / 2, pipeCentre.y - (facing.y * odMm) / 2, pipeCentre.z - (facing.z * odMm) / 2);
  return part(uid, partId, base, frameEuler(pipeAxis, facing));
}

export function run(uid: string, size: ConduitSizeId, startMm: Vec3Mm, startDir: Dir3, segments: RunSegment[], refs: { start?: string; end?: string } = {}): ConduitRun {
  return {
    type: 'run',
    uid,
    size,
    startMm,
    startDir,
    segments,
    ...(refs.start ? { startPortRef: refs.start } : {}),
    ...(refs.end ? { endPortRef: refs.end } : {}),
  };
}

export const straight = (lengthMm: number): RunSegment => ({ kind: 'straight', lengthMm });
export const factoryBend = (partId: string, towardDir: Dir3): RunSegment => ({ kind: 'factory-bend', partId, towardDir });
export const shoeBend = (shoeId: string, radiusMm: number, angleDeg: number, towardDir: Dir3): RunSegment => ({
  kind: 'bend',
  shoeId,
  radiusMm,
  angleDeg,
  towardDir,
});
