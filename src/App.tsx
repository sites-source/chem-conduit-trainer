import { useFrame, useThree } from '@react-three/fiber';
import { BimViewport, CatalogInspector } from './scene';
import { HudLayout } from './ui';
import { useSession } from './store/useSession';
import { sessionStore } from './store/sessionStore';
import * as levelRuntime from './store/levelRuntime';
import { LEVELS } from './data/levels';
import type { LevelId, SceneId } from './types';

declare global {
  interface Window {
    /** E2E／效能稽核讀取（計畫書 §8.3 05-perf-zero-texture） */
    __DEBUG_RENDERER_INFO__?: {
      textures: number;
      geometries: number;
      calls: number;
      triangles: number;
      webgl: boolean;
    };
  }
}

/** 每幀將 renderer.info 暴露給 E2E 測試；BimViewport／CatalogInspector 的 Canvas 內也要掛載 */
export function RendererInfoProbe() {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    const { memory, render } = gl.info;
    window.__DEBUG_RENDERER_INFO__ = {
      textures: memory.textures,
      geometries: memory.geometries,
      calls: render.calls,
      triangles: render.triangles,
      webgl: gl.getContext() !== null,
    };
  });
  return null;
}

const params = new URLSearchParams(window.location.search);
const VIEW = params.get('view'); // 'inspector' → Catalog Inspector（Gate 2）

/** 開機關卡：`?level=LV03&scene=EX-3600`；只給 scene 時選第一個可玩該場景的關卡 */
function bootLevel(): { levelId: LevelId; sceneId: SceneId } {
  const lv = params.get('level') as LevelId | null;
  const sc = params.get('scene') as SceneId | null;
  const levels = Object.values(LEVELS).filter((l) => l !== undefined);
  const level =
    levels.find((l) => l.id === lv && (!sc || l.sceneIds.includes(sc))) ??
    levels.find((l) => sc !== null && l.sceneIds.includes(sc)) ??
    levels[0]!;
  const sceneId = sc && level.sceneIds.includes(sc) ? sc : level.sceneIds[0]!;
  return { levelId: level.id, sceneId };
}

if (VIEW !== 'inspector' && sessionStore.getState().levelId === null) {
  const b = bootLevel();
  sessionStore.getState().loadLevel(b.levelId, b.sceneId);
  sessionStore.getState().setActiveSize(LEVELS[b.levelId]!.sizes[0]!);
}

declare global {
  interface Window {
    /** E2E 測試掛鉤（唯讀用途；不得在產品程式碼中使用） */
    __SESSION_STORE__?: typeof sessionStore;
    __LEVEL_RUNTIME__?: typeof levelRuntime;
  }
}
window.__SESSION_STORE__ = sessionStore;
window.__LEVEL_RUNTIME__ = levelRuntime;

/**
 * Orchestrator 整合點：視口＋懸浮 HUD。
 * `?view=inspector` 開 Catalog Inspector；`?level=LV01&scene=NX-4200` 指定關卡與場景。
 */
export default function App() {
  const sceneId = useSession((s) => s.sceneId) ?? 'NX-4200';

  if (VIEW === 'inspector') {
    return (
      <div className="h-full w-full" data-testid="app-root">
        <CatalogInspector>
          <RendererInfoProbe />
        </CatalogInspector>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full" data-testid="app-root">
      <BimViewport sceneId={sceneId}>
        <RendererInfoProbe />
      </BimViewport>
      <HudLayout />
    </div>
  );
}
