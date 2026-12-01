import { Canvas, useFrame, useThree } from '@react-three/fiber';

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

/** 每幀將 renderer.info 暴露給 E2E 測試 */
function RendererInfoProbe() {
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

/**
 * Wave 1 骨架：只啟動 WebGL 畫布。BIM 場景（T2-1）與 HUD（T4-1）於 Wave 2 接入。
 */
export default function App() {
  return (
    <div className="h-full w-full" data-testid="app-root">
      <Canvas
        data-testid="viewport"
        camera={{ position: [8, 6, 8], fov: 45, near: 0.01, far: 200 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#F4F6F8']} />
        <RendererInfoProbe />
      </Canvas>
    </div>
  );
}
