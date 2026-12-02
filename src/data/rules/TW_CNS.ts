/** 台灣規則檔（用戶用電設備裝置規則）。 */
import type { RuleSet } from '../../types';
import { COMMON_THRESHOLDS, PLAN_ASSUMPTION_SRC, SHOE_RADIUS_SRC } from './common';

export const TW_CNS: RuleSet = {
  id: 'TW_CNS',
  label: '台灣 用戶用電設備裝置規則',
  ...COMMON_THRESHOLDS,
  support: { nearBoxMaxMm: 900, spanMaxMm: 1500 },
  seal: {
    junctionBoxMaxMm: 450,
    exdEntryMaxMm: 50,
    boundaryRequired: true,
    // 區界密封距離：NEC 501.15(A)(4) 10 ft 類比值，design-assumption（待人類確認）
    boundaryMaxMm: 3050,
    text: '導線管密封應裝設於距離防爆（XP）型封閉箱體四百五十毫米範圍內（§475）；導線管進入耐壓防爆 d 型或增加安全 e 型封閉箱體者，應在距離管接口五十毫米範圍內加以密封（§539）',
  },
  sourceRefs: [
    PLAN_ASSUMPTION_SRC,
    SHOE_RADIUS_SRC,
    {
      kind: 'regulation',
      confidence: 'secondary',
      url: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=J0030019',
      doc: '用戶用電設備裝置規則 第475條（XP 450mm）、第539條（Ex d／Ex e 50mm）',
      specRef: 'research/T0-1b §5',
      note: '條文取自轉載版 https://6laws.net/6law/law3/用戶用電設備裝置規則.htm，正式條文待核對',
    },
  ],
};
