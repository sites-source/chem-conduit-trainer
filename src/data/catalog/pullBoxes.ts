/**
 * 非防爆プルボックス：日東工業 KOG（公共建築工事標準仕様防水形，鋼板 t1.6，IP44）。
 * 品名＝横×縦×深。350 以上已於 2025-01 停產，不收錄。
 * 來源：REAL_ASSET_SPECS §3、research/T0-1b §4。
 */
import type { PartSpec } from '../../types';
import { ALL_EMT, catalogSrc } from './helpers';

const URL = 'https://ntec.nito.co.jp/content/ppreview.html?code=C683-C601-S2331';

/** [W, H, D] */
const KOG: readonly [number, number, number][] = [
  [150, 150, 75],
  [150, 150, 100],
  [150, 150, 150],
  [200, 200, 100],
  [200, 200, 150],
  [200, 200, 200],
  [250, 250, 100],
  [250, 250, 150],
  [250, 250, 200],
  [250, 250, 250],
  [300, 300, 100],
  [300, 300, 150],
  [300, 300, 200],
  [300, 300, 250],
  [300, 300, 300],
];

export const PULL_BOX_PARTS: readonly PartSpec[] = KOG.map(([w, h, d]) => {
  const model = `${w}X${h}X${d}KOG`;
  return {
    id: `nitto-${model}`,
    kind: 'pull-box',
    category: 'conduit-fitting',
    names: { zhTW: `拉線盒 ${w}×${h}×${d}`, ja: `プルボックス ${model}`, en: `Pull Box ${w}×${h}×${d}` },
    maker: '日東工業',
    model,
    systems: ['EMT'],
    sizes: ALL_EMT,
    zones: ['NX'],
    dims: { widthMm: w, heightMm: h, depthMm: d, plateThicknessMm: 1.6 },
    sourceRef: catalogSrc(URL, 'research/T0-1b §4', '日東工業 製品情報 KOG 全尺寸表'),
  };
});
