/**
 * 電線管本體：RSG 厚鋼電線管 G16–G54、EMT ねじなし電線管 E19–E63（JIS C 8305）。
 * 來源：REAL_ASSET_SPECS §1、research/T0-1a §1／§1a／§2（Panasonic 官方＋丸一鋼管交叉核對）。
 * missingDims：管厚公差（⚠ 未確認，不收錄）。
 */
import type { ConduitSizeId, ConduitSpec, SourceRef } from '../../types';

const P_G = 'https://www2.panasonic.biz/jp/densetsu/haikan/conduit/steel/thick_steel_conduit.html';
const P_E = 'https://www2.panasonic.biz/jp/densetsu/haikan/conduit/steel/screwless_conduit_e.html';

const RSG_SRC: SourceRef = {
  kind: 'catalog',
  confidence: 'official',
  url: P_G,
  doc: 'Panasonic 商品図面 CW00316-E（厚鋼電線管 G16〜G104）；螺紋：丸一鋼管 D-0001 https://www.maruichikokan.co.jp/assets/pdf/product/d0001.pdf',
  specRef: 'research/T0-1a §1, §1a',
  note: '螺紋 CTG 山數／螺距取自丸一鋼管官方圖面；與 JIS B 0202 G 系列數值相同屬推論，未採該名稱',
};

const EMT_SRC: SourceRef = {
  kind: 'catalog',
  confidence: 'official',
  url: P_E,
  doc: 'Panasonic 商品図面 CW00314-E（ねじなし電線管E E19〜E75）；交叉：丸一鋼管 d0003.pdf',
  specRef: 'research/T0-1a §2',
};

type RsgRow = [id: ConduitSizeId, model: string, pf: string, od: number, t: number, id_: number, kg: number, tpi: number, pitch: number, eMin: number, eMax: number];
type EmtRow = [id: ConduitSizeId, model: string, od: number, tol: number, t: number, id_: number, kg: number];

const RSG_ROWS: readonly RsgRow[] = [
  ['G16', 'DW216K', 'PF1/2', 21.0, 2.3, 16.4, 1.06, 14, 1.8143, 16, 19],
  ['G22', 'DW222K', 'PF3/4', 26.5, 2.3, 21.9, 1.37, 14, 1.8143, 19, 22],
  ['G28', 'DW228K', 'PF1', 33.3, 2.5, 28.3, 1.9, 11, 2.3091, 22, 25],
  ['G36', 'DW236K', 'PF1-1/4', 41.9, 2.5, 36.9, 2.43, 11, 2.3091, 25, 28],
  ['G42', 'DW242K', 'PF1-1/2', 47.8, 2.5, 42.8, 2.79, 11, 2.3091, 25, 28],
  ['G54', 'DW254K', 'PF2', 59.6, 2.8, 54.0, 3.92, 11, 2.3091, 28, 32],
];

const EMT_ROWS: readonly EmtRow[] = [
  ['E19', 'DW819K', 19.1, 0.15, 1.2, 16.7, 0.53],
  ['E25', 'DW825K', 25.4, 0.15, 1.2, 23.0, 0.716],
  ['E31', 'DW831K', 31.8, 0.15, 1.4, 29.0, 1.05],
  ['E39', 'DW839K', 38.1, 0.15, 1.4, 35.3, 1.27],
  ['E51', 'DW851K', 50.8, 0.15, 1.4, 48.0, 1.71],
  ['E63', 'DW863K', 63.5, 0.25, 1.6, 60.3, 2.44],
];

/** 定尺 3660±5（兩系列相同） */
const STOCK_LENGTH_MM = 3660;

export const RSG_CONDUITS: readonly ConduitSpec[] = RSG_ROWS.map(
  ([id, model, pf, od, t, idMm, kg, tpi, pitch, eMin, eMax]): ConduitSpec => ({
    id,
    system: 'RSG',
    model,
    maker: 'Panasonic',
    // 島田型錄 G→PF 呼び對應（research/T0-1b §1：G16=PF1/2 …）
    nominalInch: pf,
    odMm: od,
    odTolMm: 0.3,
    wallMm: t,
    idMm,
    stockLengthMm: STOCK_LENGTH_MM,
    massKgPerM: kg,
    thread: { name: `CTG${id.slice(1)}`, threadsPerInch: tpi, pitchMm: pitch, effectiveLenMinMm: eMin, effectiveLenMaxMm: eMax },
    sourceRef: RSG_SRC,
  }),
);

export const EMT_CONDUITS: readonly ConduitSpec[] = EMT_ROWS.map(
  ([id, model, od, tol, t, idMm, kg]): ConduitSpec => ({
    id,
    system: 'EMT',
    model,
    maker: 'Panasonic',
    // ⚠ 規格書未提供 E 管英吋對照，留空（契約缺口：nominalInch 應為選填）
    odMm: od,
    odTolMm: tol,
    wallMm: t,
    idMm,
    stockLengthMm: STOCK_LENGTH_MM,
    massKgPerM: kg,
    sourceRef: EMT_SRC,
  }),
);
