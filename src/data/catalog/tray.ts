/**
 * 非防爆區線槽與親桁用管支持（僅 NX；防爆區不設開放線槽）。
 * - QR□ ケーブルラック QR20–QR100（research/T0-1c §4）
 * - QRPS1（水平）／QRPV1（垂直）：親桁上緣（research/T0-1c §5-1）
 * - K10L：親桁下緣 —— 公司實務作法（Gate 1 R5；research/T0-1f §1-2）
 * - パイラッククリップ＝蝴蝶夾（Gate 1 R5；research/T0-1c §2-3、T0-1f §3-1）
 *
 * missingDims（⚠ 未確認，未收錄）：
 * - QR 親桁段差深度；K10L 長孔尺寸／φ14 孔心位置／板厚；クリップ帶板厚與耳片尺寸
 * - QRPS1／QRPV1／K10L 適用管徑上限（官方未載明；App 上限暫定 E63／63C，待原廠確認）
 */
import type { ConduitSizeId, PartSpec } from '../../types';
import { ALL_EMT, catalogSrc } from './helpers';

const MAKER = 'ネグロス電工';
const CATALOG = 'https://srv.negurosu.co.jp/pdf/catalog_densetsu.pdf';
const series = (id: string): string => `https://products.negurosu.co.jp/seriesdetails?id=${id}&type=2`;

const QR_WIDTHS = [20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

const racks: PartSpec[] = QR_WIDTHS.map((n) => ({
  id: `negurosu-QR${n}`,
  kind: 'cable-rack',
  category: 'tray',
  names: { zhTW: `QR 梯式線槽 W${n * 10}`, ja: `QRタイプ ケーブルラック QR${n}`, en: `Ladder Cable Rack QR${n}` },
  maker: MAKER,
  model: `QR${n}`,
  systems: ['EMT'],
  sizes: ALL_EMT,
  zones: ['NX'],
  dims: {
    widthMm: n * 10,
    lengthMm: 3000,
    sideRailHeightMm: 100,
    sideRailThicknessMm: 2.0,
    upperFlangeMm: 18,
    lowerFlangeMm: 20,
    rungWidthMm: 40,
    rungHeightMm: 20,
    rungThicknessMm: 1.6,
    rungPitchMm: 300,
    rungEndMm: 150,
  },
  sourceRef: catalogSrc(series('QR20'), 'research/T0-1c §4', '寸法図 QR20_su.jpg；電設資材カタログ p.862–863（PDF 946–947）'),
}));

const brackets: PartSpec[] = [
  {
    id: 'negurosu-QRPS1',
    kind: 'rack-conduit-bracket',
    category: 'tray',
    names: { zhTW: '線槽親桁管支持金具（水平）QRPS1', ja: '親桁用管支持金具（水平配管用）QRPS1', en: 'Rack Rail Conduit Bracket (horizontal) QRPS1' },
    maker: MAKER,
    model: 'QRPS1',
    systems: ['EMT'],
    sizes: ALL_EMT,
    zones: ['NX'],
    // outreachMm：頂板自親桁外側面向外總長
    dims: { widthMm: 25, outreachMm: 67, clipHoleDiaMm: 14, clipHoleFromEndMm: 11, slotFromRailMm: 26 },
    sourceRef: catalogSrc(series('QRPS1'), 'research/T0-1c §5-1', '寸法図 QRPS1_su.jpg；型錄 p.913（PDF 997）', 'official', '親桁上緣；不含管夾，須配パイラッククリップ；原廠未載明適用管徑上限'),
  },
  {
    id: 'negurosu-QRPV1',
    kind: 'rack-conduit-bracket',
    category: 'tray',
    names: { zhTW: '線槽親桁管支持金具（垂直）QRPV1', ja: '親桁用管支持金具（垂直配管用）QRPV1', en: 'Rack Rail Conduit Bracket (vertical) QRPV1' },
    maker: MAKER,
    model: 'QRPV1',
    systems: ['EMT'],
    sizes: ALL_EMT,
    zones: ['NX'],
    // outreachMm：L 形板自親桁內側算起
    dims: { widthMm: 25, outreachMm: 42, clipHoleDiaMm: 14, clipHoleFromTopMm: 11, plateHeightMm: 25, slotFromRailMm: 26 },
    sourceRef: catalogSrc(series('QRPV1'), 'research/T0-1c §5-1', '寸法図 QRPV1_su.jpg；型錄 p.913（PDF 997）', 'official', '親桁外側面（上緣附近）；不含管夾，須配パイラッククリップ'),
  },
  {
    id: 'negurosu-K10L',
    kind: 'rack-conduit-bracket',
    category: 'tray',
    names: { zhTW: 'C 型鋼唇緣夾具 K10L（線槽下緣）', ja: 'リップみぞ形鋼用電線管支持金具 K10L', en: 'Lip Channel Conduit Bracket K10L' },
    maker: MAKER,
    model: 'K10L',
    systems: ['EMT'],
    sizes: ALL_EMT,
    zones: ['NX'],
    // outreachMm：頂板總長（深），自側板外面量到勾爪外端；grip 起訖點為圖面判讀（中信心度）
    dims: {
      widthMm: 29,
      outreachMm: 60,
      clipHoleDiaMm: 14,
      heightMm: 56,
      gripUpperMm: 14,
      gripLowerMm: 24.5,
      fitPlateThkMinMm: 1.6,
      fitPlateThkMaxMm: 3.2,
    },
    practiceNote: '公司實務作法（非原廠應用例）',
    sourceRef: catalogSrc(
      series('K10L'),
      'research/T0-1f §1-2',
      '寸法図 K10L_su.jpg；型錄 p.16（PDF 100）',
      'official',
      '原廠應用例僅夾 QR 親桁上緣；下緣夾持依 Gate 1 R5 照做並標示公司實務作法',
    ),
  },
];

/** パイラッククリップ：[model, sizes, A, B, ねじ徑, ねじ長] */
const CLIPS: readonly [string, readonly ConduitSizeId[], number, number, number, number][] = [
  ['19C', ['E19'], 39, 14, 5, 20],
  ['25C22C', ['E25', 'G22'], 48, 14, 5, 20],
  ['31C28C', ['E31', 'G28'], 57, 18, 5, 20],
  ['39C', ['E39'], 62, 20, 5, 20],
  ['51C', ['E51'], 78, 21, 5, 20],
  ['63C', ['E63'], 92, 20, 6, 25],
  ['16C', ['G16'], 41, 14, 5, 20],
  ['36C', ['G36'], 74, 22, 5, 25],
  ['42C', ['G42'], 80, 21, 6, 25],
  ['54C', ['G54'], 90, 20, 6, 25],
];

const clips: PartSpec[] = CLIPS.map(([model, sizes, a, b, sd, sl]) => ({
  id: `negurosu-${model}`,
  kind: 'pipe-rack-clip',
  category: 'tray',
  names: { zhTW: `蝴蝶夾 ${model}`, ja: `パイラッククリップ ${model}`, en: `Pipe Rack Clip ${model}` },
  maker: MAKER,
  model,
  systems: [...new Set(sizes.map((s) => (s.startsWith('E') ? 'EMT' : 'RSG') as 'EMT' | 'RSG'))],
  sizes,
  zones: ['NX'],
  dims: { heightMm: a, bandWidthMm: b, screwDiaMm: sd, screwLengthMm: sl },
  sourceRef: catalogSrc(CATALOG, 'research/T0-1c §2-3', '電設資材カタログ 2026/27A p.18（PDF 102）', 'official', 'Y 規格值；兩片相同半環（＝蝴蝶夾，Gate 1 R5）'),
}));

export const TRAY_PARTS: readonly PartSpec[] = [...racks, ...brackets, ...clips];
