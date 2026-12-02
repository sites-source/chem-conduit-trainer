import type { Deg, Mm, SourceRef } from './common';

export type RuleSetId = 'TW_CNS' | 'JP_JIS';

export type Severity = 'pass' | 'warn' | 'fail';

/**
 * 法規門檻設定檔。所有門檻只能從這裡讀，禁止在 core/validator 中硬編碼。
 * 彎曲半徑規則（Gate 1 R6）：RSG 中心半徑必須等於所選鞋模 R；不採 6×ID。
 */
export interface RuleSet {
  id: RuleSetId;
  label: string;
  /** 兩拉線盒間累計彎角 */
  cumulativeBend: { warnAboveDeg: Deg; failAboveDeg: Deg };
  /** 內角小於此值判銳角 */
  minInnerAngleDeg: Deg;
  bendRadius: { mode: 'equal-to-shoe'; toleranceMm: Mm };
  /** 電管與化學管表面最小淨距 */
  chemicalClearanceMm: Mm;
  /** 支持點間距 */
  support: { nearBoxMaxMm: Mm; spanMaxMm: Mm };
  /**
   * 密封接頭（シーリングフィッチング）距離規定。
   * JP：分岐／接続／端末処理を行う接続箱から 45cm 以内。
   * TW：XP 箱 450mm（§475）；IEC Ex d／Ex e 箱 管接口 50mm（§539）。
   */
  seal: {
    junctionBoxMaxMm: Mm;
    exdEntryMaxMm?: Mm;
    boundaryRequired: boolean;
    /**
     * 區界密封接頭距區界牆中心面的最大沿管距離。日本指針僅規定「境界に設ける」無數值；
     * 採 NEC 501.15(A)(4) 的 3.05 m 作為教學假設（Wave 3 待人類確認）。
     */
    boundaryMaxMm: Mm;
    text: string;
  };
  sourceRefs: readonly SourceRef[];
}
