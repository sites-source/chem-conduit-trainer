/**
 * HUD 共用的衍生狀態 hooks（只讀 store 與 data；不做業務運算）。
 */
import { getLevel } from '../data/levels';
import { SCENES } from '../data/scenes';
import { useSession } from '../store/useSession';
import type { ConduitRun, ConduitSizeId, LevelConfig, LevelId, SceneId, Zone } from '../types';

/** App.tsx 開機時已 loadLevel；此為 store 尚未就緒時的退回值 */
export function useSceneId(): SceneId {
  return useSession((s) => s.sceneId) ?? 'NX-4200';
}

export function useZone(): Zone {
  return SCENES[useSceneId()].zone;
}

export function defaultLevelFor(zone: Zone): LevelId {
  return zone === 'EX' ? 'LV03' : 'LV01';
}

export function useLevel(): LevelConfig {
  const levelId = useSession((s) => s.levelId);
  const zone = useZone();
  return getLevel(levelId ?? defaultLevelFor(zone));
}

function findRun(entities: readonly { uid: string; type: string }[], uid: string | null): ConduitRun | null {
  if (!uid) return null;
  const e = entities.find((x) => x.uid === uid);
  return e && e.type === 'run' ? (e as ConduitRun) : null;
}

/** 3D 中選取的管段 */
export function useSelectedRun(): ConduitRun | null {
  const selection = useSession((s) => s.selection);
  const entities = useSession((s) => s.entities);
  return findRun(entities, selection);
}

/** 正在編輯的管段（store.activeRunUid） */
export function useActiveRun(): ConduitRun | null {
  const uid = useSession((s) => s.activeRunUid);
  const entities = useSession((s) => s.entities);
  return findRun(entities, uid);
}

/**
 * 目前管徑：編輯中管段 → store.activeSize（須屬於關卡 sizes）→ 關卡第一個管徑。
 * 防爆場景永遠不會回傳 EMT。
 */
export function useActiveSize(): ConduitSizeId {
  const active = useActiveRun();
  const picked = useSession((s) => s.activeSize);
  const level = useLevel();
  const zone = useZone();
  const fallback = level.sizes[0] ?? (zone === 'EX' ? 'G22' : 'E25');
  const size = active?.size ?? (picked && level.sizes.includes(picked) ? picked : fallback);
  if (zone === 'EX' && size.startsWith('E')) return fallback;
  return size;
}
