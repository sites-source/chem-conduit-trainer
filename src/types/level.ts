import type { TriName, Vec3Mm } from './common';
import type { ConduitSizeId, ConduitSystem } from './catalog';
import type { PlacedEntity } from './entities';
import type { SceneId } from './geometry';
import type { RuleSetId, Severity } from './rules';

export type LevelId = 'LV01' | 'LV02' | 'LV03';
export type PlayMode = 'guided' | 'exam';

export interface LevelStep {
  id: string;
  title: TriName;
  /** 現場眉角（教學模式小卡） */
  tip?: string;
  /** 本步驟完成條件所檢查的零件 kind 或動作 */
  requires: readonly string[];
  /** 對應參考解答中的實體 uid（教學模式顯示鬼影、吸附目標；步驟完成判定） */
  solutionUids: readonly string[];
}

export interface LevelConfig {
  id: LevelId;
  title: TriName;
  /** 可遊玩的場景（Gate 1 第 3 輪：開局選深度） */
  sceneIds: readonly SceneId[];
  system: ConduitSystem;
  sizes: readonly ConduitSizeId[];
  /** 可用零件 ID 白名單 */
  allowedPartIds: readonly string[];
  steps: readonly LevelStep[];
  /** 起點端口（`<instanceId>/<portId>`，例 `VMB-01/upper-entry-right`） */
  fromPort: string;
  /** 終點：機台端口、或 `RACK`（接至 QR 線槽） */
  toPort: string;
  /** QR 線槽夾持側預設值（Gate 1 R5） */
  rackSide?: 'top' | 'bottom';
  /** 箱體防爆型式（key＝參考解答零件 uid）；STH-1 依 Gate 2 決議 7 為 Exd */
  boxProtection?: Readonly<Record<string, 'XP' | 'Exd' | 'Exe'>>;
  /** 參考解答：依安裝順序，須通過 validator 零 fail（tests/unit/levels.solution.test.ts） */
  solution: readonly PlacedEntity[];
}

export interface ValidationIssue {
  ruleKey: string;
  severity: Severity;
  message: string;
  /** 法規依據（顯示於驗收報告） */
  ruleRef: string;
  ruleSet: RuleSetId;
  entityUids: readonly string[];
  /** 飛鏡定位點 */
  focusMm?: Vec3Mm;
  /** 穿透深度或實測距離 */
  measuredMm?: number;
}
