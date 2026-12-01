import { useFrame, useThree } from '@react-three/fiber';
import { BimViewport, CatalogInspector } from './scene';
import { HudLayout } from './ui';
import { useSession } from './store/useSession';
import type { SceneId } from './types';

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
const SCENE_PARAM = params.get('scene') as SceneId | null;

/**
 * Orchestrator 整合點：視口＋懸浮 HUD。
 * `?view=inspector` 開 Catalog Inspector；`?scene=NX-4200` 指定場景（預設 NX-4200）。
 */
export default function App() {
  const sceneId = useSession((s) => s.sceneId) ?? SCENE_PARAM ?? 'NX-4200';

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
