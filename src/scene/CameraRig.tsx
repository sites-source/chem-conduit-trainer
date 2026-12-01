/**
 * [3D BIM Dev] T2-1 鏡頭：自由透視（右鍵旋轉、中鍵／Shift+右鍵平移、滾輪縮放；左鍵保留給點選放置）
 * ＋六個正交預設（store.viewPreset），並平滑飛鏡至 store.cameraFocus。
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MOUSE, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSession } from '../store/useSession';
import type { ViewPreset } from '../store';
import { s } from '../core/geometry';

export interface SceneFrame {
  /** 場景包絡（mm）：用於預設視角與正交縮放 */
  minMm: { x: number; y: number; z: number };
  maxMm: { x: number; y: number; z: number };
}

const DIRS: Record<Exclude<ViewPreset, 'free'>, { dir: [number, number, number]; up: [number, number, number] }> = {
  front: { dir: [0, 0, 1], up: [0, 1, 0] },
  back: { dir: [0, 0, -1], up: [0, 1, 0] },
  left: { dir: [-1, 0, 0], up: [0, 1, 0] },
  right: { dir: [1, 0, 0], up: [0, 1, 0] },
  top: { dir: [0, 1, 0], up: [0, 0, -1] },
  bottom: { dir: [0, -1, 0], up: [0, 0, 1] },
};

/** 左鍵不做鏡頭操作（點選／吸附放置） */
const NONE = -1 as MOUSE;

export function CameraRig({ frame }: { frame: SceneFrame }) {
  const viewPreset = useSession((st) => st.viewPreset);
  const focus = useSession((st) => st.cameraFocus);
  const controls = useRef<OrbitControlsImpl>(null);
  const size = useThree((st) => st.size);
  const set = useThree((st) => st.set);
  const isOrtho = viewPreset !== 'free';
  const cams = useMemo(() => ({ p: new PerspectiveCamera(45, 1, 0.01, 200), o: new OrthographicCamera(-1, 1, 1, -1, 0.01, 200) }), []);
  const persp = useRef(cams.p);
  const ortho = useRef(cams.o);
  // 依視角切換預設相機；兩台相機長駐，避免 makeDefault 切換的競態
  useLayoutEffect(() => {
    cams.p.aspect = size.width / Math.max(1, size.height);
    cams.p.updateProjectionMatrix();
    cams.o.left = -size.width / 2;
    cams.o.right = size.width / 2;
    cams.o.top = size.height / 2;
    cams.o.bottom = -size.height / 2;
    cams.o.updateProjectionMatrix();
    set({ camera: isOrtho ? cams.o : cams.p });
  }, [isOrtho, size.width, size.height, cams, set]);

  const min = new Vector3(s(frame.minMm.x), s(frame.minMm.y), s(frame.minMm.z));
  const max = new Vector3(s(frame.maxMm.x), s(frame.maxMm.y), s(frame.maxMm.z));
  const center = min.clone().add(max).multiplyScalar(0.5);
  const ext = max.clone().sub(min);
  const key = `${frame.minMm.x},${frame.maxMm.x},${frame.maxMm.z}`;

  // 自由視角初始位置（前右上方俯瞰）
  const home = useRef({ pos: new Vector3(), target: new Vector3() });
  useEffect(() => {
    const target = new Vector3(center.x, s(2200), center.z);
    const pos = target.clone().add(new Vector3(ext.x * 0.62, ext.y * 0.62, ext.z * 1.55 + 3.6));
    home.current = { pos, target };
    persp.current?.position.copy(pos);
    controls.current?.target.copy(target);
    controls.current?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // 正交預設
  useEffect(() => {
    const c = controls.current;
    if (viewPreset === 'free') {
      const p = persp.current;
      if (p && c) {
        p.position.copy(home.current.pos);
        p.up.set(0, 1, 0);
        c.target.copy(home.current.target);
        c.update();
      }
      return;
    }
    const o = ortho.current;
    if (!o || !c) return;
    const { dir, up } = DIRS[viewPreset];
    const d = new Vector3(...dir);
    o.up.set(...up);
    o.position.copy(center).add(d.clone().multiplyScalar(40));
    o.lookAt(center);
    const horiz = viewPreset === 'left' || viewPreset === 'right' ? ext.z : ext.x;
    const vert = viewPreset === 'top' || viewPreset === 'bottom' ? ext.z : ext.y;
    o.zoom = Math.min(size.width / (horiz * 1.12), size.height / (vert * 1.12));
    o.updateProjectionMatrix();
    c.target.copy(center);
    c.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewPreset, key, size.width, size.height]);

  // 飛鏡
  const fly = useRef<{ t: number; fromT: Vector3; toT: Vector3; fromP: Vector3; toP: Vector3 } | null>(null);
  useEffect(() => {
    const c = controls.current;
    if (!focus || !c) return;
    const cam = c.object;
    const toT = new Vector3(s(focus.targetMm.x), s(focus.targetMm.y), s(focus.targetMm.z));
    const offset = cam.position.clone().sub(c.target);
    const dist = isOrtho ? offset.length() : Math.min(offset.length(), 3);
    const toP = toT.clone().add(offset.normalize().multiplyScalar(dist));
    fly.current = { t: 0, fromT: c.target.clone(), toT, fromP: cam.position.clone(), toP };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.seq]);

  useFrame((_, dt) => {
    const f = fly.current;
    const c = controls.current;
    if (!f || !c) return;
    f.t = Math.min(1, f.t + dt / 0.6);
    const k = 1 - Math.pow(1 - f.t, 3);
    c.target.lerpVectors(f.fromT, f.toT, k);
    c.object.position.lerpVectors(f.fromP, f.toP, k);
    c.update();
    if (f.t >= 1) fly.current = null;
  });

  return (
    <>
      <OrbitControls
        key={isOrtho ? 'o' : 'p'}
        ref={controls}
        camera={isOrtho ? cams.o : cams.p}
        makeDefault
        enableDamping={false}
        enableRotate={!isOrtho}
        mouseButtons={{ LEFT: NONE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE }}
        screenSpacePanning
        maxDistance={60}
        minDistance={0.05}
      />
    </>
  );
}
