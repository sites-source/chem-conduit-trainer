/**
 * Panasonic 電線管付屬品（JIS C 8330，製造元パナソニック SPT）。
 * - RSG 厚鋼：DF11 カップリング、DF12 ロックナット、DFZ14／DFZ15 ブッシング、DF13 ノーマルベンド
 * - EMT ねじなし：DS01 カップリング、DS02 アースコネ、DS03 ノーマルベンド（Gate 1 R3：EMT 90° 彎一律 DS03；
 *   EMT 不現場彎管，Gate 1 決議 1）、DS54 管端ブッシング
 * - C 系列（EMT 入盒用）：DS12 ロックナット、DS14K／DS15K ブッシング
 * 來源：REAL_ASSET_SPECS §2、research/T0-1a §3–§4。
 *
 * missingDims（⚠ 未確認，未收錄）：
 * - DF11 內螺紋長；DS02 套筒外徑；DS03 套筒外徑；DS54 外徑（Gate 1 Q14：待 Vカタ DXF 量測後補入）
 */
import type { ConduitSizeId, PartSpec } from '../../types';
import { catalogSrc, cName } from './helpers';

const D = {
  DF11: 'https://www2.panasonic.biz/ideacontout/2025/12/09/2025120900200006.PDF',
  DF12: 'https://www2.panasonic.biz/ideacontout/2025/12/09/2025120900200022.PDF',
  DF13: 'https://www2.panasonic.biz/ideacontout/2025/12/09/2025120900200032.PDF',
  DFZ14: 'https://www2.panasonic.biz/ideacontout/2025/12/09/2025120900200412.PDF',
  DFZ15: 'https://www2.panasonic.biz/ideacontout/2025/12/09/2025120900200423.PDF',
  DS01: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200079.PDF',
  DS02: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200086.PDF',
  DS03: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200092.PDF',
  DS0319: 'https://www2.panasonic.biz/ideacontout/2026/04/10/2026041000200385.PDF',
  DS54: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200362.PDF',
  DS12: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200112.PDF',
  DS14: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200119.PDF',
  DS15: 'https://www2.panasonic.biz/ideacontout/2025/12/10/2025121000200126.PDF',
} as const;

const MAKER = 'Panasonic';

// ───────────────────────── RSG 厚鋼 ─────────────────────────

/** [size, model, φD, L] */
const DF11: readonly [ConduitSizeId, string, number, number][] = [
  ['G16', 'DF1116', 25, 38],
  ['G22', 'DF1122', 31, 44],
  ['G28', 'DF1128', 37.5, 50],
  ['G36', 'DF1136', 48.5, 56],
  ['G42', 'DF1142', 54.5, 56],
  ['G54', 'DF1154', 68, 64],
];

const rsgCouplings: PartSpec[] = DF11.map(([size, model, od, l]) => ({
  id: `pana-${model}`,
  kind: 'rsg-coupling',
  category: 'conduit-fitting',
  names: { zhTW: `厚鋼管接頭 ${size}`, ja: `カップリング（厚鋼）${size}`, en: `RSG Coupling ${size}` },
  maker: MAKER,
  model,
  systems: ['RSG'],
  sizes: [size],
  zones: ['EX', 'NX'],
  dims: { odMm: od, lengthMm: l },
  sourceRef: catalogSrc(D.DF11, 'research/T0-1a §3a', 'Panasonic 商品図面 CW00175-A'),
}));

/** [size, model, D, A, E, t, gear?]  六角：D＝對邊（Gate 1 Q13）；歯車：D＝外徑、A＝φA */
type NutRow = [ConduitSizeId, string, number, number, number, number, boolean];

function locknutDims([, , d, a, e, t, gear]: NutRow): Record<string, number> {
  return gear
    ? { thicknessMm: t, notchWidthMm: e, gearOdMm: d, gearRootDiaMm: a }
    : { thicknessMm: t, notchWidthMm: e, acrossFlatsMm: d };
}

const DF12: readonly NutRow[] = [
  ['G16', 'DF1216', 27, 27, 4, 3.6, false],
  ['G22', 'DF1222', 33, 33, 5, 3.6, false],
  ['G28', 'DF1228', 41, 41, 6, 4.5, false],
  ['G36', 'DF1236', 49, 49, 7, 4.5, false],
  ['G42', 'DF1242', 61, 56, 7, 4.5, true],
  ['G54', 'DF1254', 74, 68, 7, 5, true],
];

const rsgLocknuts: PartSpec[] = DF12.map((row) => {
  const [size, model, , , , , gear] = row;
  return {
    id: `pana-${model}`,
    kind: 'rsg-locknut',
    category: 'conduit-fitting',
    names: {
      zhTW: `厚鋼鎖緊螺母 ${size}${gear ? '（齒輪型）' : '（六角型）'}`,
      ja: `ロックナット（厚鋼）${size}`,
      en: `RSG Locknut ${size}`,
    },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX', 'NX'],
    dims: locknutDims(row),
    sourceRef: catalogSrc(D.DF12, 'research/T0-1a §3b', 'Panasonic 商品図面 CW00319-A', 'official', '六角型以型錄 D 為對邊寬（Gate 1 Q13 決議）'),
  };
});

/** DFZ15 キャップ付絶縁ブッシング：[size, model, A, φD, H1, H2, φd] */
const DFZ15: readonly [ConduitSizeId, string, number, number, number, number, number][] = [
  ['G16', 'DFZ1516', 26.5, 24, 13, 16, 15.4],
  ['G22', 'DFZ1522', 33, 30.5, 14, 17, 20.9],
  ['G28', 'DFZ1528', 40, 37.5, 15, 18, 26.3],
  ['G36', 'DFZ1536', 49, 46.5, 16, 18.5, 33.6],
  ['G42', 'DFZ1542', 56, 53, 17, 19.5, 38.5],
  ['G54', 'DFZ1554', 69, 65, 18, 21.8, 50.3],
];

/** DFZ14 金屬ブッシング：[size, model, A, φD, H, φd] */
const DFZ14: readonly [ConduitSizeId, string, number, number, number, number][] = [
  ['G16', 'DFZ1416', 26.5, 24, 13, 16.3],
  ['G22', 'DFZ1422', 33, 30.5, 14, 23.1],
  ['G28', 'DFZ1428', 40, 37.5, 15, 29],
  ['G36', 'DFZ1436', 49, 46.5, 16, 36.8],
  ['G42', 'DFZ1442', 56, 53, 17, 42.3],
  ['G54', 'DFZ1454', 69, 65, 18, 53.5],
];

const rsgBushings: PartSpec[] = [
  ...DFZ15.map(([size, model, a, d, h1, h2, bore]): PartSpec => ({
    id: `pana-${model}`,
    kind: 'rsg-bushing',
    category: 'conduit-fitting',
    names: { zhTW: `厚鋼附蓋絕緣護口 ${size}`, ja: `キャップ付絶縁ブッシング（厚鋼）${size}`, en: `RSG Insulated Bushing ${size}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX', 'NX'],
    dims: { lugOdMm: a, headOdMm: d, heightMm: h2, bodyHeightMm: h1, boreMm: bore },
    sourceRef: catalogSrc(D.DFZ15, 'research/T0-1a §3c', 'Panasonic 商品図面 CW00452-A'),
  })),
  ...DFZ14.map(([size, model, a, d, h, bore]): PartSpec => ({
    id: `pana-${model}`,
    kind: 'rsg-bushing',
    category: 'conduit-fitting',
    names: { zhTW: `厚鋼金屬護口 ${size}`, ja: `ブッシング（厚鋼）${size}`, en: `RSG Metal Bushing ${size}` },
    maker: MAKER,
    model,
    systems: ['RSG'],
    sizes: [size],
    zones: ['EX', 'NX'],
    dims: { lugOdMm: a, headOdMm: d, heightMm: h, boreMm: bore },
    sourceRef: catalogSrc(D.DFZ14, 'research/T0-1a §3c', 'Panasonic 商品図面 CW00451-A'),
  })),
];

/** DF13 ノーマルベンド：[size, model, φD, R, L2, L1, L] */
const DF13: readonly [ConduitSizeId, string, number, number, number, number, number][] = [
  ['G16', 'DF1316', 21.0, 90, 60, 18, 150],
  ['G22', 'DF1322', 26.5, 110, 70, 20, 180],
  ['G28', 'DF1328', 33.3, 140, 75, 23, 215],
  ['G36', 'DF1336', 41.9, 170, 80, 26, 250],
  ['G42', 'DF1342', 47.8, 210, 85, 26, 295],
  // Gate 1 Q12 決議：原圖 L=345 與 R+L2=335 矛盾，以 R235／L335 建模
  ['G54', 'DF1354', 59.6, 235, 100, 30, 335],
];

const rsgBends: PartSpec[] = DF13.map(([size, model, od, r, l2, l1, l]) => ({
  id: `pana-${model}`,
  kind: 'rsg-normal-bend',
  category: 'conduit-fitting',
  names: { zhTW: `厚鋼 90° 成品彎頭 ${size}`, ja: `ノーマルベンド（厚鋼）${size}`, en: `RSG 90° Normal Bend ${size}` },
  maker: MAKER,
  model,
  systems: ['RSG'],
  sizes: [size],
  zones: ['EX', 'NX'],
  dims: { conduitOdMm: od, centerRadiusMm: r, legLengthMm: l2, threadLengthMm: l1, overallLengthMm: l },
  sourceRef: catalogSrc(
    D.DF13,
    'research/T0-1a §3d',
    'Panasonic 商品図面 CW00177-B',
    'official',
    size === 'G54' ? '原圖 L＝345 與 R＋L2＝335 自相矛盾；依 Gate 1 Q12 決議採 R235／L335 建模' : undefined,
  ),
}));

// ───────────────────────── EMT ねじなし ─────────────────────────

/** DS01：[size, model, φd, L, t, 止めねじ間距 L2, 止めねじ數] */
const DS01: readonly [ConduitSizeId, string, number, number, number, number, number][] = [
  ['E19', 'DS0119', 19.6, 57, 2.0, 40, 2],
  ['E25', 'DS0125', 25.9, 66, 2.0, 49, 2],
  ['E31', 'DS0131', 32.3, 76, 2.0, 60, 4],
  ['E39', 'DS0139', 38.6, 86, 2.3, 70, 4],
  ['E51', 'DS0151', 51.3, 95, 2.3, 80, 4],
  ['E63', 'DS0163', 64.2, 105, 2.5, 79, 4],
];

const emtCouplings: PartSpec[] = DS01.map(([size, model, bore, l, t, pitch, n]) => ({
  id: `pana-${model}`,
  kind: 'emt-coupling',
  category: 'conduit-fitting',
  names: { zhTW: `EMT 無牙管接頭 ${size}`, ja: `ねじなしカップリング ${size}`, en: `EMT Set-screw Coupling ${size}` },
  maker: MAKER,
  model,
  systems: ['EMT'],
  sizes: [size],
  zones: ['NX'],
  // odMm＝d＋2t（計算值，research 標「次級推算」）
  dims: { boreMm: bore, lengthMm: l, wallMm: t, odMm: Math.round((bore + 2 * t) * 10) / 10, setScrewPitchMm: pitch },
  counts: { setScrews: n },
  sourceRef: catalogSrc(D.DS01, 'research/T0-1a §4a', 'Panasonic 商品図面 CW00317-B', 'official', '外徑 odMm 為 φd＋2t 計算值；E31 以上附センターストップ'),
}));

/** DS02 アースコネ：[size, model, φD, L1, L2, φd, おねじ外徑] */
const DS02: readonly [ConduitSizeId, string, number, number, number, number, number][] = [
  ['E19', 'DS02192', 19.6, 12, 20, 13.6, 19.1],
  ['E25', 'DS02252', 25.9, 13, 20, 20.0, 25.4],
  ['E31', 'DS02312', 32.3, 14, 23, 27.0, 31.8],
  ['E39', 'DS02392', 38.6, 16, 25, 33.0, 38.1],
  ['E51', 'DS02512', 51.3, 16, 25, 45.0, 50.8],
  ['E63', 'DS02632', 64.2, 18, 30, 56.0, 63.5],
];

const emtConnectors: PartSpec[] = DS02.map(([size, model, bore, l1, l2, minBore, threadOd]) => ({
  id: `pana-${model}`,
  kind: 'emt-box-connector',
  category: 'conduit-fitting',
  names: {
    zhTW: `EMT 入盒接頭 ${size}（箱側 ${cName(size)} 螺紋）`,
    ja: `ねじなしボックスコネクタ アースコネ ${size}`,
    en: `EMT Box Connector ${size}`,
  },
  maker: MAKER,
  model,
  systems: ['EMT'],
  sizes: [size],
  zones: ['NX'],
  dims: { boreMm: bore, threadLengthMm: l1, sleeveLengthMm: l2, threadOdMm: threadOd, minBoreMm: minBore },
  sourceRef: catalogSrc(D.DS02, 'research/T0-1a §4b', 'Panasonic 商品図面 CW00150-D', 'official', '箱側為 C 系列（薄鋼）螺紋，箱內鎖固須配 C 系列ロックナット；套筒外徑圖面無數值，不收錄'),
}));

/** DS03 ねじなしノーマルベンド：[size, model, φd, R, L2, L1, L, t, url] */
const DS03: readonly [ConduitSizeId, string, number, number, number, number, number, number, string][] = [
  ['E19', 'DS0319', 19.6, 90, 45, 30, 135, 1.6, D.DS0319],
  ['E25', 'DS0325', 25.9, 120, 50, 34, 170, 1.2, D.DS03],
  ['E31', 'DS0331', 32.3, 150, 60, 39, 210, 1.4, D.DS03],
  ['E39', 'DS0339', 38.6, 180, 75, 44, 255, 1.4, D.DS03],
  ['E51', 'DS0351', 51.3, 230, 100, 49, 330, 1.4, D.DS03],
  ['E63', 'DS0363', 64.2, 290, 120, 55, 410, 1.6, D.DS03],
];

const emtBends: PartSpec[] = DS03.map(([size, model, bore, r, l2, l1, l, t, url]) => ({
  id: `pana-${model}`,
  kind: 'emt-normal-bend',
  category: 'conduit-fitting',
  names: { zhTW: `EMT 90° 成品彎頭 ${size}`, ja: `ねじなしノーマルベンド ${size}`, en: `EMT 90° Normal Bend ${size}` },
  maker: MAKER,
  model,
  systems: ['EMT'],
  sizes: [size],
  zones: ['NX'],
  dims: { boreMm: bore, centerRadiusMm: r, legLengthMm: l2, sleeveLengthMm: l1, overallLengthMm: l, wallMm: t },
  sourceRef: catalogSrc(
    url,
    'research/T0-1a §4d',
    size === 'E19' ? 'Panasonic 商品図面 CW00713（2026-04-21）' : 'Panasonic 商品図面 CW00151-B',
    'official',
    'EMT 不現場彎管，方向變化一律用 DS03（Gate 1 決議 1／R3）',
  ),
}));

/** DS54 管端ブッシング：[size, model, L, L1, φd1, φd2] */
const DS54: readonly [ConduitSizeId, string, number, number, number, number][] = [
  ['E19', 'DS5419', 23, 13.5, 19.6, 15.6],
  ['E25', 'DS5425', 23, 13.5, 25.9, 21.9],
  ['E31', 'DS5431', 25, 14.5, 32.3, 28.3],
  ['E39', 'DS5439', 35, 23.5, 38.6, 34.6],
  ['E51', 'DS5451', 37, 24.5, 51.3, 47.4],
  ['E63', 'DS5463', 38, 26, 64.2, 60],
];

const emtEndBushings: PartSpec[] = DS54.map(([size, model, l, l1, d1, d2]) => ({
  id: `pana-${model}`,
  kind: 'emt-end-bushing',
  category: 'conduit-fitting',
  names: { zhTW: `EMT 管端護口 ${size}`, ja: `ねじなしブッシング（管端用）${size}`, en: `EMT End Bushing ${size}` },
  maker: MAKER,
  model,
  systems: ['EMT'],
  sizes: [size],
  zones: ['NX'],
  dims: { heightMm: l, sleeveLengthMm: l1, boreMm: d1, insulatorBoreMm: d2 },
  sourceRef: catalogSrc(D.DS54, 'research/T0-1a §4c', 'Panasonic 商品図面 CW00153-B', 'official', '外徑圖面無數值，不收錄'),
}));

// ───────────────────────── C 系列（EMT 入盒） ─────────────────────────

/** DS12：[EMT size, model, D, A, E, t, gear?] */
const DS12: readonly NutRow[] = [
  ['E19', 'DS1219', 24, 24, 4, 3.2, false],
  ['E25', 'DS1225', 31.5, 31.5, 5, 3.2, false],
  ['E31', 'DS1231', 38, 38, 6, 3.6, false],
  ['E39', 'DS1239', 45, 45, 7, 3.6, false],
  ['E51', 'DS1251', 65, 60, 7, 5.0, true],
  ['E63', 'DS1263', 79, 73, 7, 5.0, true],
];

const cLocknuts: PartSpec[] = DS12.map((row) => {
  const [size, model, , , , , gear] = row;
  const c = cName(size);
  return {
    id: `pana-${model}`,
    kind: 'c-locknut',
    category: 'conduit-fitting',
    names: {
      zhTW: `C 系列鎖緊螺母 ${c}${gear ? '（齒輪型）' : '（六角型）'}`,
      ja: `ロックナット（薄鋼・ねじなし共用）${c}`,
      en: `Locknut ${c} (EMT connector)`,
    },
    maker: MAKER,
    model,
    systems: ['EMT'],
    sizes: [size],
    zones: ['NX'],
    dims: locknutDims(row),
    sourceRef: catalogSrc(D.DS12, 'research/T0-1a §4c', 'Panasonic 商品図面 CW00318-B', 'official', '六角型以型錄 D 為對邊寬（Gate 1 Q13 決議）'),
  };
});

/** DS15xxK キャップ付絶縁：[size, model, A, H, φD, φd] */
const DS15: readonly [ConduitSizeId, string, number, number, number, number][] = [
  ['E19', 'DS1519K', 26.5, 15.6, 24, 14.1],
  ['E25', 'DS1525K', 33, 16.8, 30.5, 20.2],
  ['E31', 'DS1531K', 40, 17.7, 37.5, 25.9],
  ['E39', 'DS1539K', 47.5, 19.7, 44, 31.8],
  ['E51', 'DS1551K', 60.5, 21.1, 57, 43.5],
  ['E63', 'DS1563K', 74, 24.2, 70, 55],
];

/** DS14xxK 金屬：[size, model, A, H, φD, φd] */
const DS14: readonly [ConduitSizeId, string, number, number, number, number][] = [
  ['E19', 'DS1419K', 26.5, 13, 24, 16.4],
  ['E25', 'DS1425K', 33, 14, 30.5, 22.7],
  ['E31', 'DS1431K', 40, 15, 37.5, 29.1],
  ['E39', 'DS1439K', 47.5, 16, 44, 35.2],
  ['E51', 'DS1451K', 60.5, 17, 57, 48],
  ['E63', 'DS1463K', 74, 20, 70, 60],
];

const cBushings: PartSpec[] = [
  ...DS15.map(([size, model, a, h, d, bore]): PartSpec => ({
    id: `pana-${model}`,
    kind: 'c-bushing',
    category: 'conduit-fitting',
    names: {
      zhTW: `C 系列附蓋絕緣護口 ${cName(size)}`,
      ja: `キャップ付絶縁ブッシング（薄鋼・ねじなし共用）${cName(size)}`,
      en: `Insulated Bushing ${cName(size)}`,
    },
    maker: MAKER,
    model,
    systems: ['EMT'],
    sizes: [size],
    zones: ['NX'],
    dims: { lugOdMm: a, headOdMm: d, heightMm: h, boreMm: bore },
    sourceRef: catalogSrc(D.DS15, 'research/T0-1a §4c', 'Panasonic 商品図面 CW00502'),
  })),
  ...DS14.map(([size, model, a, h, d, bore]): PartSpec => ({
    id: `pana-${model}`,
    kind: 'c-bushing',
    category: 'conduit-fitting',
    names: {
      zhTW: `C 系列金屬護口 ${cName(size)}`,
      ja: `ブッシング（薄鋼・ねじなし共用）${cName(size)}`,
      en: `Metal Bushing ${cName(size)}`,
    },
    maker: MAKER,
    model,
    systems: ['EMT'],
    sizes: [size],
    zones: ['NX'],
    dims: { lugOdMm: a, headOdMm: d, heightMm: h, boreMm: bore },
    sourceRef: catalogSrc(D.DS14, 'research/T0-1a §4c', 'Panasonic 商品図面 CW00501'),
  })),
];

export const FITTING_PARTS: readonly PartSpec[] = [
  ...rsgCouplings,
  ...rsgLocknuts,
  ...rsgBushings,
  ...rsgBends,
  ...emtCouplings,
  ...emtConnectors,
  ...emtBends,
  ...emtEndBushings,
  ...cLocknuts,
  ...cBushings,
];
