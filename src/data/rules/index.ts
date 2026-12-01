import type { RuleSet, RuleSetId } from '../../types';
import { JP_JIS } from './JP_JIS';
import { TW_CNS } from './TW_CNS';

export { JP_JIS, TW_CNS };

export const RULE_SETS: Record<RuleSetId, RuleSet> = {
  TW_CNS,
  JP_JIS,
};
