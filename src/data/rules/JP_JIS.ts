/** 日本規則檔（工場電気設備防爆指針 ガス蒸気防爆2006／内線規程）。 */
import type { RuleSet } from '../../types';
import { COMMON_THRESHOLDS, PLAN_ASSUMPTION_SRC, SHOE_RADIUS_SRC } from './common';

export const JP_JIS: RuleSet = {
  id: 'JP_JIS',
  label: '日本 工場電気設備防爆指針（ガス蒸気防爆2006）',
  ...COMMON_THRESHOLDS,
  support: { nearBoxMaxMm: 300, spanMaxMm: 2000 },
  seal: {
    junctionBoxMaxMm: 450,
    boundaryRequired: true,
    // 指針 4233(1) 僅規定設於境界，無距離數值；暫用 3050 作教學假設（待人類確認）
    boundaryMaxMm: 3050,
    text: '分岐接続、直線接続又は端末処理を行う接続箱から45cm以内',
  },
  sourceRefs: [
    PLAN_ASSUMPTION_SRC,
    SHOE_RADIUS_SRC,
    {
      kind: 'regulation',
      confidence: 'official',
      url: 'https://www.jniosh.johas.go.jp/publication/doc/tr/TR_No39.pdf',
      doc: 'NIIS-TR-No.39 4233 シーリングを施す箇所（p.170–171）',
      specRef: 'research/T0-1b §5',
    },
  ],
};
