/**
 * [3D BIM Dev] T2-3 線槽：ネグロス QR ケーブルラック、QRPS1／QRPV1（上緣）、K10L（下緣，公司實務作法）、
 * パイラッククリップ（蝴蝶夾）。薄板板厚未載 → 零厚度平面；クリップ帶板厚未載 → 半透明包絡。
 */
import { Matrix4, Shape, Vector3 } from 'three';
import type { PartSpec } from '../../../types';
import { dim, maxConduitOd } from '../fittings';
import { circlePath, extrude, mergeAll, rectShape, s, sheet } from '../primitives';
import type { GeoPiece, PartGeometry, PendingFeature } from '../types';

/** 親桁斷面（右側，外面在 u=+W/2），u→Z、v→Y，Y 0..h；上翼 uf、下翼 lf 朝內 */
function railProfile(W: number, h: number, t: number, uf: number, lf: number, side: 1 | -1): Shape {
  const o = (W / 2) * side;
  const pts: [number, number][] = [
    [o, 0],
    [o, h],
    [o - uf * side, h],
    [o - uf * side, h - t],
    [o - t * side, h - t],
    [o - t * side, t],
    [o - lf * side, t],
    [o - lf * side, 0],
  ];
  const sh = new Shape();
  pts.forEach(([u, v], i) => (i === 0 ? sh.moveTo(s(u), s(v)) : sh.lineTo(s(u), s(v))));
  sh.closePath();
  return sh;
}

export interface RackLayout {
  rails: GeoPiece;
  /** 子桁（單件幾何＋instances） */
  rungs: GeoPiece;
}

/**
 * QR ラック：沿 X（x0..x1）、寬 W 沿 Z 置中、底面 Y=0。子桁 C 40×20 t1.6 開口朝下，
 * 置於下翼板上，自端距 rungEnd 起每 rungPitch 一支（InstancedMesh）。
 */
export function buildRackLayout(spec: PartSpec, x0: number, x1: number): RackLayout {
  const W = dim(spec, 'widthMm');
  const h = dim(spec, 'sideRailHeightMm');
  const t = dim(spec, 'sideRailThicknessMm');
  const uf = dim(spec, 'upperFlangeMm');
  const lf = dim(spec, 'lowerFlangeMm');
  const rw = dim(spec, 'rungWidthMm');
  const rh = dim(spec, 'rungHeightMm');
  const rt = dim(spec, 'rungThicknessMm');
  const pitch = dim(spec, 'rungPitchMm');
  const end = dim(spec, 'rungEndMm');
  const rails = mergeAll([extrude(railProfile(W, h, t, uf, lf, 1), 'x', x0, x1), extrude(railProfile(W, h, t, uf, lf, -1), 'x', x0, x1)]);
  // 子桁斷面：u→X、v→Y，擠出沿 Z
  const c = new Shape();
  const pts: [number, number][] = [
    [-rw / 2, t],
    [-rw / 2 + rt, t],
    [-rw / 2 + rt, t + rh - rt],
    [rw / 2 - rt, t + rh - rt],
    [rw / 2 - rt, t],
    [rw / 2, t],
    [rw / 2, t + rh],
    [-rw / 2, t + rh],
  ];
  pts.forEach(([u, v], i) => (i === 0 ? c.moveTo(s(u), s(v)) : c.lineTo(s(u), s(v))));
  c.closePath();
  const rung = extrude(c, 'z', -(W / 2 - t), W / 2 - t);
  const instances: Matrix4[] = [];
  for (let x = x0 + end; x <= x1 - end + 1e-6; x += pitch) instances.push(new Matrix4().makeTranslation(s(x), 0, 0));
  return { rails: { role: 'support', geometry: rails }, rungs: { role: 'support', geometry: rung, instances } };
}

export function buildCableRack(spec: PartSpec): PartGeometry {
  const L = dim(spec, 'lengthMm');
  const { rails, rungs } = buildRackLayout(spec, -L / 2, L / 2);
  return {
    pieces: [rails, rungs],
    pending: [{ key: 'railStep', label: '親桁段差深度未載 → 以平直 C 形（上翼 18／下翼 20 朝內）表示', handling: 'omitted' }],
    notes: [`W=${dim(spec, 'widthMm')}、親桁高 ${dim(spec, 'sideRailHeightMm')} t${dim(spec, 'sideRailThicknessMm')}、子桁 C ${dim(spec, 'rungWidthMm')}×${dim(spec, 'rungHeightMm')} t${dim(spec, 'rungThicknessMm')} @${dim(spec, 'rungPitchMm')}（子桁 ${rungs.instances?.length ?? 0} 支）`],
  };
}

/** 平面板（零厚度）：在平面 (origin, u, v) 上的矩形 u0..u1 × v0..v1（mm），可帶圓孔 */
function plate(origin: Vector3, u: Vector3, v: Vector3, u0: number, v0: number, u1: number, v1: number, hole?: { u: number; v: number; d: number }) {
  const sh = rectShape(u0, v0, u1, v1);
  if (hole) sh.holes.push(circlePath(hole.d / 2, hole.u, hole.v));
  const n = new Vector3().crossVectors(u, v);
  const m = new Matrix4().makeBasis(u, v, n).setPosition(s(origin.x), s(origin.y), s(origin.z));
  return sheet(sh, m);
}

const SHEET_PENDING: PendingFeature = { key: 'sheetThickness', label: '金具板厚未載 → 以零厚度平面表示', handling: 'envelope' };

/**
 * 親桁用金具，局部座標以親桁為準：親桁外面 z=0（線槽內側為 −Z）、沿親桁方向 X。
 * - QRPS1：上緣，頂板在 y=0（親桁頂），自外面向外 67；C 鉤沿外面下至親桁底（−rackHeight）。
 * - QRPV1：上緣，水平板自親桁內面（z=−t）起 42，外端立板高 25（向上），孔距頂 11。
 * - K10L：下緣（公司實務作法），頂板在 y=0（親桁底面下方），自下翼內端（z=−lowerFlange）起深 60，外端側板向下 56。
 */
export function buildRackBracket(spec: PartSpec, rack?: PartSpec): PartGeometry & { clipMount: { p: Vector3; n: Vector3 } } {
  const w = dim(spec, 'widthMm');
  const out = dim(spec, 'outreachMm');
  const hole = dim(spec, 'clipHoleDiaMm');
  const X = new Vector3(1, 0, 0);
  const Y = new Vector3(0, 1, 0);
  const Z = new Vector3(0, 0, 1);
  const notes: string[] = [];
  const pending: PendingFeature[] = [SHEET_PENDING];
  if (spec.model === 'QRPS1') {
    const rackH = rack ? dim(rack, 'sideRailHeightMm') : undefined;
    const fromEnd = spec.dims.clipHoleFromEndMm ?? out / 2;
    // 頂板在 XZ 平面：u=X、v=−Z → 以 v=Z 時 normal = X×Z = −Y（雙面材質，方向不影響顯示）
    const top = plate(new Vector3(), X, Z, -w / 2, 0, w / 2, out, { u: 0, v: out - fromEnd, d: hole });
    const parts = [top];
    if (rackH !== undefined) {
      parts.push(plate(new Vector3(), X, Y, -w / 2, -rackH, w / 2, 0));
      notes.push(`C 鉤高度取 QR 親桁高 ${rackH}（鉤住上下緣；鉤形細部未載）`);
    } else pending.push({ key: 'hook', label: 'C 鉤（高度依親桁）', handling: 'omitted' });
    return {
      pieces: [{ role: 'sheet', geometry: mergeAll(parts) }],
      pending,
      notes: [...notes, `寬 ${w}、頂板外伸 ${out}、φ${hole} 孔距端 ${fromEnd}`],
      clipMount: { p: new Vector3(0, 0, out - fromEnd), n: Y.clone() },
    };
  }
  if (spec.model === 'QRPV1') {
    const ph = dim(spec, 'plateHeightMm');
    const fromTop = spec.dims.clipHoleFromTopMm ?? ph / 2;
    const t = rack ? dim(rack, 'sideRailThicknessMm') : 0;
    const zEnd = out - t;
    const horiz = plate(new Vector3(), X, Z, -w / 2, -t, w / 2, zEnd);
    const vert = plate(new Vector3(0, 0, zEnd), X, Y, -w / 2, 0, w / 2, ph, { u: 0, v: ph - fromTop, d: hole });
    return {
      pieces: [{ role: 'sheet', geometry: mergeAll([horiz, vert]) }],
      pending,
      notes: [`寬 ${w}、自親桁內面外伸 ${out}、立板高 ${ph}、φ${hole} 孔距頂 ${fromTop}`],
      clipMount: { p: new Vector3(0, ph - fromTop, zEnd), n: Z.clone() },
    };
  }
  // K10L
  const h = dim(spec, 'heightMm');
  const lf = rack ? dim(rack, 'lowerFlangeMm') : 0;
  const zEnd = out - lf;
  const top = plate(new Vector3(), X, Z, -w / 2, -lf, w / 2, zEnd);
  const side = plate(new Vector3(0, 0, zEnd), X, Y, -w / 2, -h, w / 2, 0);
  pending.push({ key: 'holes', label: 'K10L 2-φ14 孔心位置／長孔尺寸未載 → 孔不畫，クリップ置於側板中央（近似）', handling: 'omitted' });
  return {
    pieces: [{ role: 'sheet', geometry: mergeAll([top, side]) }],
    pending,
    notes: [`${w}×${h}×${out}、夾持 ${spec.dims.gripUpperMm ?? '?'}／${spec.dims.gripLowerMm ?? '?'}、適用板厚 ${spec.dims.fitPlateThkMinMm ?? '?'}–${spec.dims.fitPlateThkMaxMm ?? '?'}`, spec.practiceNote ?? ''],
    clipMount: { p: new Vector3(0, -h / 2, zEnd), n: Z.clone() },
  };
}

/**
 * パイラッククリップ包絡：安裝面 y=0、向 +Y 高 A；帶寬 B 沿管軸 X；寬度取管外徑 od（帶板厚未載）。
 * 管中心近似在 y=od/2（管貼安裝面）。
 */
export function buildPipeRackClip(spec: PartSpec, odOverride?: number): PartGeometry {
  const A = dim(spec, 'heightMm');
  const B = dim(spec, 'bandWidthMm');
  const od = odOverride ?? maxConduitOd(spec);
  const sh = rectShape(-od / 2, 0, od / 2, A);
  sh.holes.push(circlePath(od / 2 - 0.05, 0, od / 2));
  return {
    pieces: [{ role: 'pending', geometry: extrude(sh, 'x', -B / 2, B / 2) }],
    pending: [
      { key: 'bandThickness', label: `クリップ帶板厚／耳片尺寸未載 → 以管外徑 φ${od} 寬 × A=${A} × B=${B} 半透明包絡示意`, handling: 'envelope' },
      { key: 'screw', label: `附屬なべねじ M${dim(spec, 'screwDiaMm')}×${dim(spec, 'screwLengthMm')} 未建模`, handling: 'omitted' },
    ],
    notes: [`A=${A}（安裝面至下端鎖耳）、B=${B}；管中心位置為近似`],
  };
}

export type ClampSide = 'top' | 'bottom';

/**
 * 線槽夾持組合（T2-3）：side='top' → QRPS1／QRPV1；side='bottom' → K10L（practiceNote）。
 * 回傳金具＋クリップ包絡（局部座標同 buildRackBracket），以及近似管中心與管軸方向。
 */
export function buildRackClampAssembly(
  bracket: PartSpec,
  clip: PartSpec,
  rack: PartSpec,
  side: ClampSide,
  conduitOdMm: number,
): PartGeometry & { conduitCenterMm: Vector3; conduitAxis: Vector3; side: ClampSide } {
  const isTop = bracket.model === 'QRPS1' || bracket.model === 'QRPV1';
  if ((side === 'top') !== isTop) throw new Error(`${bracket.model} cannot be used on the ${side} side`);
  const b = buildRackBracket(bracket, rack);
  const c = buildPipeRackClip(clip, conduitOdMm);
  const { p, n } = b.clipMount;
  // クリップ局部：+Y＝離開安裝面、+X＝管軸。QRPV1 管為垂直（管軸 Y）。
  const axis = bracket.model === 'QRPV1' ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const third = new Vector3().crossVectors(axis, n);
  const m = new Matrix4().makeBasis(axis, n, third).setPosition(s(p.x), s(p.y), s(p.z));
  const clipGeo = mergeAll(c.pieces.map((pc) => pc.geometry.clone().applyMatrix4(m)));
  const center = p.clone().add(n.clone().multiplyScalar(conduitOdMm / 2));
  return {
    pieces: [...b.pieces, { role: 'pending', geometry: clipGeo }],
    ...(b.lines ? { lines: b.lines } : {}),
    pending: [...b.pending, ...c.pending],
    notes: [...b.notes, ...c.notes, side === 'bottom' ? '下緣夾持＝公司實務作法（非原廠應用例）' : '上緣夾持（原廠應用例）'],
    conduitCenterMm: center,
    conduitAxis: axis,
    side,
  };
}
