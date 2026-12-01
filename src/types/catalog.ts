import type { Deg, Mm, SourceRef, TriName, Zone } from './common';

/** 管種：EMT＝ねじなし電線管 E（無牙薄鋼）；RSG＝厚鋼電線管 G（有牙） */
export type ConduitSystem = 'EMT' | 'RSG';

export type EmtSizeId = 'E19' | 'E25' | 'E31' | 'E39' | 'E51' | 'E63';
export type RsgSizeId = 'G16' | 'G22' | 'G28' | 'G36' | 'G42' | 'G54';
export type ConduitSizeId = EmtSizeId | RsgSizeId;

export const EMT_SIZES: readonly EmtSizeId[] = ['E19', 'E25', 'E31', 'E39', 'E51', 'E63'];
export const RSG_SIZES: readonly RsgSizeId[] = ['G16', 'G22', 'G28', 'G36', 'G42', 'G54'];

export interface ConduitSpec {
  id: ConduitSizeId;
  system: ConduitSystem;
  /** 製品品番（例 DW825K） */
  model: string;
  maker: string;
  /** RSG：PF 呼び（例 PF1/2）；EMT 型錄無英制呼稱，省略 */
  nominalInch?: string;
  odMm: Mm;
  odTolMm: Mm;
  wallMm: Mm;
  /** 內徑＝OD−2t */
  idMm: Mm;
  stockLengthMm: Mm;
  massKgPerM: number;
  /** RSG 螺紋（CTG）；EMT 為 undefined */
  thread?: { name: string; threadsPerInch: number; pitchMm: Mm; effectiveLenMinMm: Mm; effectiveLenMaxMm: Mm };
  sourceRef: SourceRef;
}

/**
 * 零件種類。幾何工廠依 kind 解讀 dims 欄位；新增 kind 需同步更新 PART_DIM_KEYS。
 */
export type PartKind =
  | 'rsg-coupling'
  | 'rsg-locknut'
  | 'rsg-bushing'
  | 'rsg-normal-bend'
  | 'emt-coupling'
  | 'emt-box-connector'
  | 'emt-normal-bend'
  | 'emt-end-bushing'
  | 'c-locknut'
  | 'c-bushing'
  | 'seal-fitting'
  | 'ex-junction-box'
  | 'ex-nipple'
  | 'ex-union'
  | 'pull-box'
  | 'channel'
  | 'channel-clamp'
  | 'hanger-bolt'
  | 'hanger-fitting'
  | 'channel-nut'
  | 'trapeze-hanger'
  | 'cable-rack'
  | 'rack-conduit-bracket'
  | 'pipe-rack-clip';

export type PartCategory = 'conduit-fitting' | 'explosion-proof' | 'support' | 'tray';

export interface PartSpec {
  /** 全域唯一 ID（例 'pana-DS0325'） */
  id: string;
  kind: PartKind;
  category: PartCategory;
  names: TriName;
  maker: string;
  /** 正式品番（例 'SFT-22H'、'25C22C'） */
  model: string;
  /** 適用管種；支撐零件可同時適用兩者 */
  systems: readonly ConduitSystem[];
  /** 適用管徑（共用品番例：25C22C → ['E25','G22']） */
  sizes: readonly ConduitSizeId[];
  /** 可使用的區域 */
  zones: readonly Zone[];
  /** 依 kind 定義的實寸（mm）；只放長度，不放數量 */
  dims: Readonly<Record<string, Mm>>;
  /** 無單位數量（例 setScrews、coverBolts、hubMaxLong_G22） */
  counts?: Readonly<Record<string, number>>;
  /** 幾何為近似（例 STH ハブ位置、K10L 下緣用法） */
  approximate?: { reason: string };
  /** 非原廠應用例等教學標示 */
  practiceNote?: string;
  sourceRef: SourceRef;
}

/** CACTUS カクタス BS-XX ベンダーシュー */
export interface BenderShoeSpec {
  id: string;
  /** 本專案只對 RSG 彎管（EMT 不現場彎管，Gate 1 決議 1） */
  size: RsgSizeId;
  centerRadiusMm: Mm;
  innerRadiusMm: Mm;
  maxAnglePerPushDeg: Deg;
  compatibleBenders: readonly ('SB' | 'GB')[];
  sourceRef: SourceRef;
}
