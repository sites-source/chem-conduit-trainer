/**
 * [3D BIM Dev 所有] 場景層公開出口。App.tsx 只依賴這兩個元件名稱與 props。
 */
import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { getScene } from '../data/scenes';
import type { SceneId } from '../types';
import { BimScene } from './BimScene';
import { CameraRig } from './CameraRig';
import { ShortcutController } from './ShortcutController';
import { LabelOverlay, LabelProjector } from './labels';

export { CatalogInspector } from './CatalogInspector';

export interface BimViewportProps {
  sceneId: SceneId;
  /** App 傳入、必須掛在 <Canvas> 內的元件（例 RendererInfoProbe） */
  children?: ReactNode;
}

/** 主 3D 視口：自帶 <Canvas>，渲染指定場景；鍵盤由 ShortcutController 統一處理 */
export function BimViewport({ sceneId, children }: BimViewportProps) {
  const scene = getScene(sceneId);
  const xMin = scene.boundaryWall ? scene.boundaryWall.xMm - scene.boundaryWall.thicknessMm - 1500 : 0;
  return (
    <>
      <ShortcutController sceneId={sceneId} />
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Canvas data-testid="viewport" shadows={false} dpr={[1, 2]} gl={{ antialias: true }} onContextMenu={(e) => e.preventDefault()}>
        <color attach="background" args={['#F4F6F8']} />
        <CameraRig frame={{ minMm: { x: xMin, y: 0, z: 0 }, maxMm: { x: scene.roomMm.w, y: scene.roomMm.h, z: scene.roomMm.d } }} />
        <BimScene sceneId={sceneId} />
        <LabelProjector />
        {children}
      </Canvas>
      <LabelOverlay />
      </div>
    </>
  );
}
