/** catalog 資料檔共用的小工具（純資料，無業務邏輯）。 */
import type { Confidence, ConduitSizeId, SourceRef } from '../../types';

export const ALL_EMT: readonly ConduitSizeId[] = ['E19', 'E25', 'E31', 'E39', 'E51', 'E63'];
export const ALL_RSG: readonly ConduitSizeId[] = ['G16', 'G22', 'G28', 'G36', 'G42', 'G54'];
export const ALL_SIZES: readonly ConduitSizeId[] = [...ALL_EMT, ...ALL_RSG];

/** 型錄來源（kind 'catalog'） */
export function catalogSrc(url: string, specRef: string, doc?: string, confidence: Confidence = 'official', note?: string): SourceRef {
  const ref: SourceRef = { kind: 'catalog', confidence, url, specRef };
  if (doc !== undefined) ref.doc = doc;
  if (note !== undefined) ref.note = note;
  return ref;
}

/** G16 → 'PF1/2' 等（島田型錄螺紋呼び；research/T0-1b §1） */
export const PF_BY_RSG: Readonly<Record<string, string>> = {
  G16: 'PF1/2',
  G22: 'PF3/4',
  G28: 'PF1',
  G36: 'PF1-1/4',
  G42: 'PF1-1/2',
  G54: 'PF2',
};

/** E19 → 'C19'（ボックスコネクタ箱側為 C 系列螺紋；research/T0-1a §4b–4c） */
export function cName(size: ConduitSizeId): string {
  return `C${size.slice(1)}`;
}
