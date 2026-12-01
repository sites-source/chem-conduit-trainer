/**
 * [3D BIM Dev] T2-3 支撐：ネグロス D1/D2/D1A、DC 管夾、W3/8 吊りボルト、DHN/DHU、D1T 吊架橫擔。
 * C 型鋼唇邊回折、管夾帶板厚、W3/8 螺紋外徑皆未載 → 不建模（見 pending）。
 */
import { Shape, Vector3 } from 'three';
import { getPart } from '../../../data/catalog';
import type { PartSpec } from '../../../types';
import { dim, maxConduitOd } from '../fittings';
import { boxMm, circleLineMm, circlePath, extrude, linesFromMm, rectShape, s, sheet } from '../primitives';
import { Matrix4 } from 'three';
import type { PartGeometry, PendingFeature } from '../types';

/**
 * C 型鋼斷面（開口朝 +Y），u→Z、v→Y；寬 W、高 H、開口 slot、板厚 t。
 * 上緣只做水平翼板（(W−slot)/2），唇邊向下回折部分未載 → 省略。
 */
export function channelProfile(W: number, H: number, slot: number, t: number): Shape {
  const pts: [number, number][] = [
    [-W / 2, 0],
    [W / 2, 0],
    [W / 2, H],
    [slot / 2, H],
    [slot / 2, H - t],
    [W / 2 - t, H - t],
    [W / 2 - t, t],
    [-W / 2 + t, t],
    [-W / 2 + t, H - t],
    [-slot / 2, H - t],
    [-slot / 2, H],
    [-W / 2, H],
  ];
  const sh = new Shape();
  pts.forEach(([u, v], i) => (i === 0 ? sh.moveTo(s(u), s(v)) : sh.lineTo(s(u), s(v))));
  sh.closePath();
  return sh;
}

const LIP_PENDING: PendingFeature = { key: 'lip', label: 'C 型鋼唇邊回折尺寸未載 → 只建水平翼板，回折省略', handling: 'omitted' };

/** D1/D2/D1A：沿 X 置中，開口朝 +Y */
export function buildChannel(spec: PartSpec, lengthOverrideMm?: number): PartGeometry {
  const W = dim(spec, 'widthMm');
  const H = dim(spec, 'heightMm');
  const L = lengthOverrideMm ?? dim(spec, 'lengthMm');
  const geo = extrude(channelProfile(W, H, dim(spec, 'slotWidthMm'), dim(spec, 'thicknessMm')), 'x', -L / 2, L / 2);
  const lines: number[] = [];
  const pitch = spec.dims.holePitchMm;
  if (pitch !== undefined) {
    const end = spec.dims.holeEndMm ?? pitch / 2;
    const hd = spec.dims.holeDiaMm ?? 0;
    const sl = spec.dims.backSlotLengthMm ?? hd;
    const fromBack = spec.dims.sideHoleFromBackMm ?? H / 2;
    for (let x = -L / 2 + end; x <= L / 2 - end + 1e-6; x += pitch) {
      // 背面長孔（底面 Y=0）
      const y = -0.05;
      lines.push(x - sl / 2, y, -hd / 2, x + sl / 2, y, -hd / 2, x - sl / 2, y, hd / 2, x + sl / 2, y, hd / 2);
      lines.push(x - sl / 2, y, -hd / 2, x - sl / 2, y, hd / 2, x + sl / 2, y, -hd / 2, x + sl / 2, y, hd / 2);
      // 側孔
      for (const z of [-W / 2 - 0.05, W / 2 + 0.05]) {
        lines.push(...circleLineMm(new Vector3(x, fromBack, z), new Vector3(1, 0, 0), new Vector3(0, 1, 0), hd / 2, 8));
      }
    }
  }
  return {
    pieces: [{ role: 'support', geometry: geo }],
    ...(lines.length ? { lines: linesFromMm(lines) } : {}),
    pending: [LIP_PENDING],
    notes: [`${W}W×${H}H、開口 ${dim(spec, 'slotWidthMm')}、t${dim(spec, 'thicknessMm')}、定尺 ${dim(spec, 'lengthMm')}`],
  };
}

/**
 * DC 管夾：基面 Y=0（D 型鋼上表面）、管軸沿 X、夾寬 B 沿 Z；
 * 外形以 B×A 矩形包絡減去管外徑圓（管貼於 D 型鋼上），沿管軸擠出夾帶寬 32。
 */
export function buildChannelClamp(spec: PartSpec): PartGeometry {
  const A = dim(spec, 'heightAboveChannelMm');
  const B = dim(spec, 'widthMm');
  const bw = dim(spec, 'bandWidthMm');
  const od = maxConduitOd(spec);
  const sh = rectShape(-B / 2, 0, B / 2, A);
  sh.holes.push(circlePath(od / 2 - 0.05, 0, od / 2 + 0.05));
  return {
    pieces: [{ role: 'support', geometry: extrude(sh, 'x', -bw / 2, bw / 2) }],
    pending: [
      { key: 'bandThickness', label: '帶板厚／弧形外形未載 → 以 A×B 外形包絡實心表示', handling: 'envelope' },
      { key: 'bolts', label: '兩側固定螺栓未建模', handling: 'omitted' },
    ],
    notes: [`A=${A}（D 型鋼上表面至頂）、B=${B}、夾帶寬 ${bw}；管孔＝適用管外徑 φ${od}`],
  };
}

/** W3/8 全ねじボルト：螺紋外徑未載 → 只畫軸線（Y 0..L） */
export function buildHangerBolt(spec: PartSpec, lengthOverrideMm?: number): PartGeometry {
  const L = lengthOverrideMm ?? dim(spec, 'lengthMm');
  return {
    pieces: [],
    lines: linesFromMm([0, 0, 0, 0, L, 0]),
    pending: [{ key: 'threadOd', label: 'W3/8 螺紋外徑（型錄未收錄）→ 吊桿只以軸線表示', handling: 'omitted' }],
    notes: [`長 ${L}`],
  };
}

/** DHN-W3 中ナット：寬 34（X）×長 32（Z）×厚 4.5（Y） */
export function buildChannelNut(spec: PartSpec): PartGeometry {
  const w = dim(spec, 'widthMm');
  const l = dim(spec, 'lengthMm');
  const t = dim(spec, 'thicknessMm');
  return {
    pieces: [{ role: 'support', geometry: boxMm(-w / 2, 0, -l / 2, w / 2, t, l / 2) }],
    pending: [{ key: 'thread', label: '螺孔／彈簧未建模', handling: 'omitted' }],
    notes: [],
  };
}

/** DHU-W3 吊り金具：板厚與折彎形狀未載 → 以零厚度 45×36 平板＋φ13.5 孔表示 */
export function buildHangerFitting(spec: PartSpec): PartGeometry {
  const w = dim(spec, 'widthMm');
  const l = dim(spec, 'lengthMm');
  const sh = rectShape(-w / 2, -l / 2, w / 2, l / 2);
  sh.holes.push(circlePath(dim(spec, 'holeDiaMm') / 2));
  const m = new Matrix4().makeRotationX(-Math.PI / 2);
  return {
    pieces: [{ role: 'sheet', geometry: sheet(sh, m) }],
    pending: [{ key: 'form', label: '板厚／折彎形狀未載 → 以零厚度平板表示', handling: 'envelope' }],
    notes: [`${w}×${l}、孔 φ${dim(spec, 'holeDiaMm')}`],
  };
}

/** D1T 吊架橫擔：D1 斷面沿 X 置中（開口朝 +Y），吊孔畫在底面 */
export function buildTrapezeHanger(spec: PartSpec): PartGeometry {
  const L = dim(spec, 'lengthMm');
  const A = dim(spec, 'boltPitchMm');
  const hd = dim(spec, 'boltHoleDiaMm');
  const slot = getPart('negurosu-D1').dims.slotWidthMm;
  if (slot === undefined) throw new Error('negurosu-D1 slotWidthMm missing');
  const geo = extrude(channelProfile(dim(spec, 'sectionWidthMm'), dim(spec, 'sectionHeightMm'), slot, dim(spec, 'thicknessMm')), 'x', -L / 2, L / 2);
  const holes = [
    ...circleLineMm(new Vector3(-A / 2, -0.05, 0), new Vector3(1, 0, 0), new Vector3(0, 0, 1), hd / 2),
    ...circleLineMm(new Vector3(A / 2, -0.05, 0), new Vector3(1, 0, 0), new Vector3(0, 0, 1), hd / 2),
  ];
  return {
    pieces: [{ role: 'support', geometry: geo }],
    lines: linesFromMm(holes),
    pending: [LIP_PENDING],
    notes: [`L=${L}、吊孔距 ${A}（端距 ${dim(spec, 'endDistanceMm')}）、適用ラック幅 ${dim(spec, 'rackWidthMm')}；開口寬取 D1 型錄值 ${slot}`],
  };
}
