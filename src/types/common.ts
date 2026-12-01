/** 資料層長度單位一律為公釐（mm）。渲染層以 SCALE 換算。 */
export type Mm = number;
export type Deg = number;

/** 渲染換算：1 Three.js unit = 1000 mm */
export const SCALE = 0.001;

/** 右手工程座標：+X 寬（左→右）、+Y 高（樓板 Y=0 向上）、+Z 深（背牆→操作側） */
export interface Vec3Mm {
  x: Mm;
  y: Mm;
  z: Mm;
}

/** 單位向量（無單位） */
export interface Dir3 {
  x: number;
  y: number;
  z: number;
}

/** 中／日／英 三語名稱 */
export interface TriName {
  zhTW: string;
  ja: string;
  en: string;
}

/**
 * 每筆資料的出處。`design-assumption` 為 Gate 1 核准的教學假設值；
 * REAL_ASSET_SPECS 中標「⚠ 未確認」的數值不得出現在任何 kind 之下。
 */
export type SourceKind = 'catalog' | 'company-drawing' | 'design-assumption' | 'calculated' | 'regulation';
export type Confidence = 'official' | 'secondary' | 'company' | 'assumption';

export interface SourceRef {
  kind: SourceKind;
  confidence: Confidence;
  /** 官方型錄／圖面 URL（kind=catalog|regulation 時必填） */
  url?: string;
  /** 文件名稱、頁碼或圖番 */
  doc?: string;
  /** 對應 REAL_ASSET_SPECS / research 檔的章節 */
  specRef?: string;
  note?: string;
}

/** 區域：非防爆（NX）／防爆（EX） */
export type Zone = 'NX' | 'EX';
