import type { LevelConfig, LevelId } from '../../types';
import { LV01 } from './LV01';
import { LV02 } from './LV02';
import { LV03 } from './LV03';

export const LEVELS: Partial<Record<LevelId, LevelConfig>> = { LV01, LV02, LV03 };

export function getLevel(id: LevelId): LevelConfig {
  const l = LEVELS[id];
  if (!l) throw new Error(`Unknown level: ${id}`);
  return l;
}
