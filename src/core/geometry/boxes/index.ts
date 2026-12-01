/**
 * [3D BIM Dev] T2-2 箱體：島田 STH-1 耐圧防爆接続箱、日東 KOG プルボックス。
 */
import { Vector3 } from 'three';
import type { PartSpec } from '../../../types';
import { dim } from '../fittings';
import { boxMm, circleLineMm, linesFromMm, mergeAll } from '../primitives';
import type { PartGeometry } from '../types';

/**
 * STH-1：本體長邊 200 沿 X、短邊 150 沿 Z，底面 Y=0；蓋在上方（Y bodyToFlange→heightMm）。
 * 安裝腳：只用已知「腳厚 10、取付穴 4-φ9 @230×115」，腳片外緣取到孔外緣（最小包絡）。
 */
export function buildSth1(spec: PartSpec): PartGeometry {
  const W = dim(spec, 'bodyWMm');
  const D = dim(spec, 'bodyDMm');
  const H = dim(spec, 'heightMm');
  const ft = dim(spec, 'footThicknessMm');
  const pa = dim(spec, 'mountPitchAMm');
  const pb = dim(spec, 'mountPitchBMm');
  const hd = dim(spec, 'mountHoleDiaMm');
  const flange = spec.dims.bodyToFlangeMm ?? H;
  const footX = pa / 2 + hd / 2;
  const footZ = pb / 2 + hd / 2;
  const body = boxMm(-W / 2, 0, -D / 2, W / 2, flange, D / 2);
  const cover = flange < H ? boxMm(-W / 2, flange, -D / 2, W / 2, H, D / 2) : undefined;
  const feet = [boxMm(W / 2, 0, -footZ, footX, ft, footZ), boxMm(-footX, 0, -footZ, -W / 2, ft, footZ)];
  const holes: number[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    holes.push(...circleLineMm(new Vector3((sx * pa) / 2, ft + 0.05, (sz * pb) / 2), new Vector3(1, 0, 0), new Vector3(0, 0, 1), hd / 2));
  }
  return {
    pieces: [
      { role: 'ex-body', geometry: mergeAll([body, ...feet, ...(cover ? [cover] : [])]) },
    ],
    lines: linesFromMm(holes),
    pending: [
      { key: 'hubs', label: 'ハブ位置／外徑官方無尺寸 → 本體不畫ハブ；接續點沿各面中心線等距（近似，Gate 1 R7）', handling: 'omitted' },
      { key: 'coverBolts', label: `蓋ボルト ${spec.counts?.coverBolts ?? 8}×M${spec.dims.coverBoltDiaMm ?? '?'} 位置未載，未建模`, handling: 'omitted' },
      { key: 'footOutline', label: '安裝腳外形未載 → 取到取付穴外緣的最小包絡', handling: 'envelope' },
    ],
    notes: [`本體 ${W}×${D}、總高 ${H}（本體至蓋 ${flange}）、腳厚 ${ft}、取付穴 4-φ${hd} @${pa}×${pb}`],
  };
}

/** KOG：横 W 沿 X、縦 H 沿 Y、深 D 沿 Z（背面 Z=0 貼牆），X／Y 置中 */
export function buildPullBox(spec: PartSpec): PartGeometry {
  const W = dim(spec, 'widthMm');
  const H = dim(spec, 'heightMm');
  const D = dim(spec, 'depthMm');
  return {
    pieces: [{ role: 'box', geometry: boxMm(-W / 2, -H / 2, 0, W / 2, H / 2, D) }],
    pending: [],
    notes: [`鋼板 t${dim(spec, 'plateThicknessMm')}；外形 ${W}×${H}×${D}`],
  };
}
