/** 兩套法規共用的門檻與來源（計畫書 §7.1；Gate 1 R6 彎曲半徑＝鞋模 R）。 */
import type { RuleSet, SourceRef } from '../../types';

export const PLAN_ASSUMPTION_SRC: SourceRef = {
  kind: 'regulation',
  confidence: 'assumption',
  doc: 'implementation_plan.md §7.1',
  note: '計畫書值，條文未逐條查證',
};

export const SHOE_RADIUS_SRC: SourceRef = {
  kind: 'design-assumption',
  confidence: 'company',
  specRef: 'REAL_ASSET_SPECS §10 R6',
  note: 'Gate 1 R6：RSG 彎曲中心半徑必須＝所選 CACTUS 鞋模 R；6×ID 規則整條刪除',
};

export const COMMON_THRESHOLDS: Pick<RuleSet, 'cumulativeBend' | 'minInnerAngleDeg' | 'bendRadius' | 'chemicalClearanceMm'> = {
  cumulativeBend: { warnAboveDeg: 270, failAboveDeg: 360 },
  minInnerAngleDeg: 90,
  bendRadius: { mode: 'equal-to-shoe', toleranceMm: 0.5 },
  chemicalClearanceMm: 150,
};
