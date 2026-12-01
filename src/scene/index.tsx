/**
 * [3D BIM Dev 所有] 場景層公開出口。App.tsx 只依賴這兩個元件名稱與 props。
 * 目前為 Wave 2 開工前的 stub，由 T2-1／T2-5 取代實作。
 */
import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import type { SceneId } from '../types';

export interface BimViewportProps {
  sceneId: SceneId;
  /** App 傳入、必須掛在 <Canvas> 內的元件（例 RendererInfoProbe） */
  children?: ReactNode;
}

/** 主 3D 視口：自帶 <Canvas>，渲染指定場景 */
export function BimViewport({ children }: BimViewportProps) {
  return (
    <Canvas data-testid="viewport" camera={{ position: [8, 6, 8], fov: 45, near: 0.01, far: 200 }}>
      <color attach="background" args={['#F4F6F8']} />
      {children}
    </Canvas>
  );
}

/** Catalog Inspector（Gate 2 審核頁）：自帶 <Canvas>，children 同上 */
export function CatalogInspector({ children }: { children?: ReactNode }) {
  return (
    <Canvas camera={{ position: [0.5, 0.4, 0.5], fov: 40, near: 0.001, far: 50 }}>
      <color attach="background" args={['#F4F6F8']} />
      {children}
    </Canvas>
  );
}
