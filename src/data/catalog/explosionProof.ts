/**
 * 島田電機 防爆零件（僅 G16–G54）。顯示正式品番（含 H 尾碼，Gate 1 R9）。
 * - SFT／SFG／SFD-□H 耐圧防爆シーリングフィッチング（research/T0-1b §1）
 * - STH-1 耐圧防爆接続箱（MVP 唯一防爆盒，Gate 1 決議 7／R7；research/T0-1e §1.3、§2.1）
 * - SNP ニップル＋SUM ユニオン：RSG 防爆件之間的連接（Gate 1 R8；research/T0-1e §3.1、§3.3）
 *
 * missingDims（⚠ 未確認，未收錄）：
 * - SNP 型錄 φD（內徑或外徑未明）
 * - STH-1 ハブ位置尺寸（官方無；依 R7 近似：沿各面中心線等距排列 → approximate）
 */
import type { ConduitSizeId, PartSpec } from '../../types';
import { ALL_RSG, catalogSrc, PF_BY_RSG } from './helpers';

const URL = {
  SFT: 'https://www.shimada-elec.co.jp/pdf/catalog/sheet/sf/sft.pdf',
  SFG: 'https://www.shimada-elec.co.jp/pdf/catalog/sheet/sf/sfg.pdf',
  SFD: 'https://www.shimada-elec.co.jp/pdf/catalog/sheet/sf/sfd.pdf',
  STH1: 'https://www.shimada-elec.co.jp/pdf/catalog/sheet/sth/sth-1.pdf',
  C_STH: 'https://www.shimada-elec.co.jp/pdf/catalog/23/012_043_2021.pdf',
  SUM: 'https://www.shimada-elec.co.jp/pdf/catalog/23/128_2021.pdf',
  SNP: 'https://www.shimada-elec.co.jp/pdf/catalog/23/129_2021.pdf',
} as const;

const MAKER = '島田電機';

/** SFT：[size, φD, (H) 最大寬, L] */
const SFT: readonly [ConduitSizeId, number, number, number][] = [
  ['G16', 30, 73, 100],
  ['G22', 35, 78, 100],
  ['G28', 43, 89, 110],
  ['G36', 52, 90, 140],
  ['G42', 60, 94, 145],
  ['G54', 72, 113, 155],
];

const sft: PartSpec[] = SFT.map(([size, d, h, l]) => {
  const model = `SFT-${size.slice(1)}H`;
  const large = size === 'G36' || size === 'G42' || size === 'G54';
  return {
    id: `shimada-${model}`,
    kind: 'seal-fitting',
    category: 'explosion-proof',
    names: { zhTW: `防爆密封接頭 縱型 ${model}`, ja: `シーリングフィッチング 縦型 ${model}`, en: `Sealing Fitting Vertical ${model}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX'],
    // closurePlugCount：16–28H＝1（僅斜向注入口，圖番 FC00025）；36H 以上＝2（另加正面ダム作業口，圖番 FC00027）
    dims: { bodyOdMm: d, maxLateralMm: h, lengthMm: l },
    counts: { closurePlugs: large ? 2 : 1 },
    sourceRef: catalogSrc(URL.SFT, 'research/T0-1b §1.1', large ? '島田 圖番 FC00027' : '島田 圖番 FC00025', 'official', `螺紋 ${PF_BY_RSG[size] ?? ''}；兩種外形皆建模（Gate 1 R9）`),
  };
});

/** SFG：[size, φD, A, φB, (H), L] */
const SFG: readonly [ConduitSizeId, number, number, number, number, number][] = [
  ['G16', 30, 43, 42, 75, 90],
  ['G22', 35, 48, 42, 80, 90],
  ['G28', 42, 56, 42, 88, 100],
  ['G36', 52, 67, 50, 108, 120],
  ['G42', 60, 75, 50, 116, 130],
  ['G54', 72, 87, 50, 128, 150],
];

const sfg: PartSpec[] = SFG.map(([size, d, a, b, h, l]) => {
  const model = `SFG-${size.slice(1)}H`;
  return {
    id: `shimada-${model}`,
    kind: 'seal-fitting',
    category: 'explosion-proof',
    names: { zhTW: `防爆密封接頭 自在型 ${model}`, ja: `シーリングフィッチング 自在型 ${model}`, en: `Sealing Fitting Universal ${model}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX'],
    dims: { bodyOdMm: d, maxLateralMm: h, lengthMm: l, domeDiaMm: b, domeSeatHeightMm: a },
    sourceRef: catalogSrc(URL.SFG, 'research/T0-1b §1.2', '島田 圖番 FC00029', 'official', `螺紋 ${PF_BY_RSG[size] ?? ''}；A 欄定義為圖面判讀`),
  };
});

/** SFD：[size, φD, φA, H, L] */
const SFD: readonly [ConduitSizeId, number, number, number, number][] = [
  ['G16', 35, 65, 85, 120],
  ['G22', 35, 65, 85, 120],
  ['G28', 45, 65, 95, 130],
  ['G36', 52, 80, 108, 140],
  ['G42', 60, 80, 115, 160],
  ['G54', 70, 80, 125, 190],
];

const sfd: PartSpec[] = SFD.map(([size, d, a, h, l]) => {
  const model = `SFD-${size.slice(1)}H`;
  return {
    id: `shimada-${model}`,
    kind: 'seal-fitting',
    category: 'explosion-proof',
    names: { zhTW: `防爆密封接頭 排水型 ${model}`, ja: `シーリングフィッチング ドレン型 ${model}`, en: `Sealing Fitting Drain ${model}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX'],
    dims: { bodyOdMm: d, maxLateralMm: h, lengthMm: l, coverDiaMm: a },
    sourceRef: catalogSrc(URL.SFD, 'research/T0-1b §1.3', '島田 圖番 FC00031', 'official', `螺紋 ${PF_BY_RSG[size] ?? ''}`),
  };
});

/** STH-1 每面ハブ上限（長邊 A/B 面 / 短邊 C/D 面），C-STH p.019 */
const STH1_HUB_MAX: readonly [ConduitSizeId, number, number][] = [
  ['G16', 5, 3],
  ['G22', 4, 2],
  ['G28', 3, 2],
  ['G36', 2, 1],
  ['G42', 2, 1],
  ['G54', 1, 1],
];

const sth1Dims: Record<string, number> = {
  bodyWMm: 200,
  bodyDMm: 150,
  heightMm: 120,
  bodyToFlangeMm: 97,
  footThicknessMm: 10,
  mountPitchAMm: 230,
  mountPitchBMm: 115,
  mountHoleDiaMm: 9,
  coverBoltDiaMm: 8,
};
const sth1Counts: Record<string, number> = { coverBolts: 8 };
for (const [size, longMax, shortMax] of STH1_HUB_MAX) {
  sth1Counts[`hubMaxLong_${size}`] = longMax;
  sth1Counts[`hubMaxShort_${size}`] = shortMax;
}

const sth1: PartSpec = {
  id: 'shimada-STH-1',
  kind: 'ex-junction-box',
  category: 'explosion-proof',
  names: { zhTW: '耐壓防爆接線盒 STH-1', ja: '耐圧防爆構造接続箱 STH-1', en: 'Flameproof Junction Box STH-1' },
  maker: MAKER,
  model: 'STH-1',
  systems: ['RSG'],
  sizes: ALL_RSG,
  zones: ['EX'],
  dims: sth1Dims,
  counts: sth1Counts,
  approximate: { reason: 'ハブ位置官方無尺寸（依訂單製作）；沿各面中心線等距排列近似建模（Gate 1 R7）' },
  sourceRef: catalogSrc(
    URL.STH1,
    'research/T0-1e §1.3, §2.1',
    '島田 標準圖面 D-1；型錄 2021 p.018–019 ' + URL.C_STH,
    'official',
    'AC7A-F 鋁鑄；蓋 8×M8 SUS304 六角穴付ボルト 10.4 N·m；d2G4／IP66；無 TC 番號',
  ),
};

/** SUM-□L：[size, φD, S1, S2, B, φC, L] */
const SUM: readonly [ConduitSizeId, number, number, number, number, number, number][] = [
  ['G16', 14.5, 21, 17, 35, 37, 58],
  ['G22', 20.5, 21, 17, 41, 43, 58],
  ['G28', 26.5, 26, 19, 50, 53, 66],
  ['G36', 34.5, 26, 19, 58, 61, 66],
  ['G42', 40, 26, 23, 67, 71, 80],
  ['G54', 52, 26, 23, 83, 87, 83],
];

const sum: PartSpec[] = SUM.map(([size, d, s1, s2, b, c, l]) => {
  const model = `SUM-${size.slice(1)}L`;
  return {
    id: `shimada-${model}`,
    kind: 'ex-union',
    category: 'explosion-proof',
    names: { zhTW: `防爆由令 ${model}`, ja: `ユニオンカップリング ${model}`, en: `Union Coupling ${model}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX'],
    dims: { maxOdMm: c, hexAcrossFlatsMm: b, lengthMm: l, s1Mm: s1, s2Mm: s2, phiDMm: d },
    sourceRef: catalogSrc(URL.SUM, 'research/T0-1e §3.1', '島田 型錄 2021 p.128', 'official', `オスねじ×メスねじ，螺紋 ${PF_BY_RSG[size] ?? ''}；RSG 防爆件間連接用（Gate 1 R8）`),
  };
});

/** SNP-□：[size, S, L]（φD 定義 ⚠ 未確認，未收錄） */
const SNP: readonly [ConduitSizeId, number, number][] = [
  ['G16', 19, 50],
  ['G22', 19, 50],
  ['G28', 23, 61],
  ['G36', 23, 61],
  ['G42', 23, 61],
  ['G54', 25, 65],
];

const snp: PartSpec[] = SNP.map(([size, s, l]) => {
  const model = `SNP-${size.slice(1)}`;
  return {
    id: `shimada-${model}`,
    kind: 'ex-nipple',
    category: 'explosion-proof',
    names: { zhTW: `防爆短管 ${model}`, ja: `ニップル ${model}`, en: `Nipple ${model}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX'],
    dims: { lengthMm: l, threadLengthMm: s },
    sourceRef: catalogSrc(URL.SNP, 'research/T0-1e §3.3', '島田 型錄 2021 p.129', 'official', `兩端オスねじ ${PF_BY_RSG[size] ?? ''}；型錄 φD 定義不明，故不收錄`),
  };
});

export const EX_PARTS: readonly PartSpec[] = [...sft, ...sfg, ...sfd, sth1, ...snp, ...sum];
