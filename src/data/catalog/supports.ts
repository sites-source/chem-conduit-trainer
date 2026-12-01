/**
 * ネグロス電工 支撐零件（NX／EX 兩區共用）。
 * - D1／D2／D1A ワールドダクター（research/T0-1c §1）
 * - DC 電線管支持クリップ（research/T0-1c §2-1；共用品番 DC25DC22、DC31DC28 為單一 PartSpec）
 * - U-ZW3 全ねじボルト W3/8（Gate 1 Q8：吊りボルト只用 W3/8；research/T0-1c §3）
 * - DHN-W3 中ナット、DHU-W3 吊り金具、D1T□ 短尺ハンガー（research/T0-1c §3）
 *
 * missingDims（⚠ 未確認，未收錄）：
 * - D1/D2 唇邊回折尺寸；DC 帶板厚；W3/8 螺紋外徑（9.525 未以 Negros 資料查證）
 */
import type { ConduitSizeId, PartSpec } from '../../types';
import { ALL_SIZES, catalogSrc } from './helpers';

const MAKER = 'ネグロス電工';
const CATALOG = 'https://srv.negurosu.co.jp/pdf/catalog_densetsu.pdf';
const series = (id: string): string => `https://products.negurosu.co.jp/seriesdetails?id=${id}&type=2`;

// ───────── D 型鋼 ─────────
const CH_BASE = { widthMm: 40, slotWidthMm: 20, thicknessMm: 2.0, lengthMm: 2500 } as const;

const channels: PartSpec[] = [
  {
    id: 'negurosu-D1',
    kind: 'channel',
    category: 'support',
    names: { zhTW: 'C 型鋼 D1（40×30）', ja: 'ワールドダクター D1', en: 'Strut Channel D1 (40×30)' },
    maker: MAKER,
    model: 'D1',
    systems: ['EMT', 'RSG'],
    sizes: ALL_SIZES,
    zones: ['NX', 'EX'],
    dims: { ...CH_BASE, heightMm: 30 },
    sourceRef: catalogSrc(series('D1'), 'research/T0-1c §1', '寸法図 D1_su.jpg', 'official', '定尺 2500（另有 2000／4000）'),
  },
  {
    id: 'negurosu-D2',
    kind: 'channel',
    category: 'support',
    names: { zhTW: 'C 型鋼 D2（40×45）', ja: 'ワールドダクター D2', en: 'Strut Channel D2 (40×45)' },
    maker: MAKER,
    model: 'D2',
    systems: ['EMT', 'RSG'],
    sizes: ALL_SIZES,
    zones: ['NX', 'EX'],
    dims: { ...CH_BASE, heightMm: 45 },
    sourceRef: catalogSrc(series('D2'), 'research/T0-1c §1', '寸法図 D2_su.jpg'),
  },
  {
    id: 'negurosu-D1A',
    kind: 'channel',
    category: 'support',
    names: { zhTW: 'C 型鋼 D1A（有孔）', ja: 'ワールドダクター D1A（穴あき）', en: 'Strut Channel D1A (slotted)' },
    maker: MAKER,
    model: 'D1A',
    systems: ['EMT', 'RSG'],
    sizes: ALL_SIZES,
    zones: ['NX', 'EX'],
    dims: {
      ...CH_BASE,
      heightMm: 30,
      backSlotLengthMm: 30,
      holeDiaMm: 10.5,
      holePitchMm: 50,
      holeEndMm: 25,
      sideHoleFromBackMm: 15,
    },
    sourceRef: catalogSrc(`https://products.negurosu.co.jp/seriesdetails?id=D1A&type=3`, 'research/T0-1c §1', '寸法図 D1A_su.jpg', 'official', '背面長孔 φ10.5×30 @50；側孔 φ10.5 @50'),
  },
];

// ───────── DC 管夾 ─────────
/** [model, sizes, A, B] */
const DC: readonly [string, readonly ConduitSizeId[], number, number][] = [
  ['DC19', ['E19'], 35, 26],
  ['DC25DC22', ['E25', 'G22'], 43, 33],
  ['DC31DC28', ['E31', 'G28'], 50, 40],
  ['DC39', ['E39'], 56, 45],
  ['DC51', ['E51'], 68, 57],
  ['DC63', ['E63'], 81, 70],
  ['DC16', ['G16'], 38, 27],
  ['DC36', ['G36'], 60, 48],
  ['DC42', ['G42'], 65, 54],
  ['DC54', ['G54'], 77, 66],
];

const dcClamps: PartSpec[] = DC.map(([model, sizes, a, b]) => ({
  id: `negurosu-${model}`,
  kind: 'channel-clamp',
  category: 'support',
  names: { zhTW: `C 型鋼管夾 ${model}`, ja: `電線管支持クリップ ${model}`, en: `Strut Conduit Clamp ${model}` },
  maker: MAKER,
  model,
  systems: [...new Set(sizes.map((s) => (s.startsWith('E') ? 'EMT' : 'RSG') as 'EMT' | 'RSG'))],
  sizes,
  // EMT 專用尺寸（DC19/39/51/63）不得進防爆區；兼用 RSG 者兩區可用
  zones: sizes.some((s) => s.startsWith('G')) ? ['NX', 'EX'] : ['NX'],
  dims: { heightAboveChannelMm: a, widthMm: b, bandWidthMm: 32 },
  sourceRef: catalogSrc(
    series('DC13'),
    'research/T0-1c §2-1',
    '寸法図 DC13_su.jpg',
    'official',
    '夾帶寬 32 為系列共通圖值（大尺寸未逐一核對）',
  ),
}));

// ───────── 吊りボルト／金具 ─────────
const hangerBolts: PartSpec[] = [1000, 2000].map((len) => ({
  id: `negurosu-U-ZW3-${len}`,
  kind: 'hanger-bolt',
  category: 'support',
  names: { zhTW: `全牙吊桿 W3/8 L${len}`, ja: `全ねじボルト W3/8 ${len}`, en: `Threaded Rod W3/8 L${len}` },
  maker: MAKER,
  model: `U-ZW3-${len}`,
  systems: ['EMT', 'RSG'],
  sizes: ALL_SIZES,
  zones: ['NX', 'EX'],
  dims: { lengthMm: len },
  sourceRef: catalogSrc(CATALOG, 'research/T0-1c §3', '電設資材カタログ 2026/27A p.1718（PDF 1802）', 'official', '鋼製只有 W3/8（Gate 1 Q8）；螺紋外徑不收錄'),
}));

const nuts: PartSpec[] = [
  {
    id: 'negurosu-DHN-W3',
    kind: 'channel-nut',
    category: 'support',
    names: { zhTW: 'C 型鋼中螺帽 W3/8', ja: 'チャンネル中ナット DHN-W3', en: 'Channel Nut DHN-W3' },
    maker: MAKER,
    model: 'DHN-W3',
    systems: ['EMT', 'RSG'],
    sizes: ALL_SIZES,
    zones: ['NX', 'EX'],
    dims: { widthMm: 34, lengthMm: 32, thicknessMm: 4.5 },
    sourceRef: catalogSrc(series('DHN-W3'), 'research/T0-1c §3', '寸法図 DHN-W3_su.jpg'),
  },
  {
    id: 'negurosu-DHU-W3',
    kind: 'hanger-fitting',
    category: 'support',
    names: { zhTW: 'C 型鋼吊掛金具 W3/8', ja: 'ハンガー吊り金具 DHU-W3', en: 'Channel Hanger Fitting DHU-W3' },
    maker: MAKER,
    model: 'DHU-W3',
    systems: ['EMT', 'RSG'],
    sizes: ALL_SIZES,
    zones: ['NX', 'EX'],
    dims: { widthMm: 45, lengthMm: 36, holeDiaMm: 13.5 },
    sourceRef: catalogSrc(series('DHU-W3'), 'research/T0-1c §3', '寸法図 DHU-W3_su.jpg'),
  },
];

// ───────── D1T 短尺ハンガー ─────────
/** [n, L, A, 適用ラック幅] */
const D1T: readonly [number, number, number, number][] = [
  [40, 400, 330, 200],
  [50, 500, 430, 300],
  [60, 600, 530, 400],
  [70, 700, 630, 500],
  [80, 800, 730, 600],
  [90, 900, 830, 700],
  [100, 1000, 930, 800],
  [110, 1100, 1030, 900],
  [120, 1200, 1130, 1000],
  [140, 1400, 1330, 1200],
];

const trapezes: PartSpec[] = D1T.map(([n, l, a, w]) => ({
  id: `negurosu-D1T${n}`,
  kind: 'trapeze-hanger',
  category: 'support',
  names: { zhTW: `門型吊架橫擔 D1T${n}`, ja: `吊りサポート用短尺ハンガー D1T${n}`, en: `Trapeze Hanger D1T${n}` },
  maker: MAKER,
  model: `D1T${n}`,
  systems: ['EMT', 'RSG'],
  sizes: ALL_SIZES,
  zones: ['NX', 'EX'],
  dims: {
    lengthMm: l,
    boltPitchMm: a,
    rackWidthMm: w,
    boltHoleDiaMm: 13.5,
    endDistanceMm: 35,
    sectionWidthMm: 40,
    sectionHeightMm: 30,
    thicknessMm: 2.0,
  },
  sourceRef: catalogSrc(series('D1T40'), 'research/T0-1c §3', '寸法図 D1T40_su.jpg'),
}));

export const SUPPORT_PARTS: readonly PartSpec[] = [...channels, ...dcClamps, ...hangerBolts, ...nuts, ...trapezes];
