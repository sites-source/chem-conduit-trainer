/**
 * [3D BIM Dev] T2-1／T2-4 BIM 場景：零貼圖平塗（MeshLambert）、半球光＋單一平行光、無陰影貼圖與後處理；
 * 房間外殼（單面牆：自房外自動剔除＝剖切視覺；EX 區界牆半透明剖切）、高架地板格線、
 * 機台、三層門型吊架、障礙管、NX 的 QR30 線槽、淨空量體（H）、1700mm 人模（P）、玩家放置的零件與管路。
 */
import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import { FrontSide, MeshLambertMaterial } from 'three';
import { getConduit, getPart } from '../data/catalog';
import { PALETTE } from '../data/palette';
import { getScene } from '../data/scenes';
import {
  buildHumanSilhouette,
  buildPartGeometry,
  buildRunGeometry,
  buildSceneStatic,
  getClearanceMaterial,
  getLineMaterial,
  getMaterial,
  OUTLINE_COLOR,
  ROOM_COLORS,
  s,
} from '../core/geometry';
import { useSession } from '../store/useSession';
import type { PlacedEntity, SceneId } from '../types';
import { DashedLines, PartMesh } from './PartMesh';

const wallMat = new MeshLambertMaterial({ color: ROOM_COLORS.wall, side: FrontSide });
const floorMat = new MeshLambertMaterial({ color: ROOM_COLORS.floor, side: FrontSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
const outsideFloorMat = new MeshLambertMaterial({ color: ROOM_COLORS.outsideFloor, side: FrontSide });
const boundaryMat = new MeshLambertMaterial({ color: ROOM_COLORS.boundaryWall, transparent: true, opacity: 0.35, depthWrite: false });
const humanMat = new MeshLambertMaterial({ color: OUTLINE_COLOR, transparent: true, opacity: 0.35, depthWrite: false, side: 2 });

const labelStyle: React.CSSProperties = {
  font: '600 11px/1.2 Inter, "Noto Sans TC", system-ui, sans-serif',
  color: '#334155',
  background: 'rgba(255,255,255,0.85)',
  border: '1px solid #CBD5E1',
  borderRadius: 4,
  padding: '2px 6px',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
};

export function Lights() {
  return (
    <>
      <hemisphereLight args={['#FFFFFF', '#CBD5E1', 2.2]} />
      <directionalLight position={[6, 12, 8]} intensity={1.6} />
    </>
  );
}

function EntityView({ entity, selected }: { entity: PlacedEntity; selected: boolean }) {
  const colorMode = useSession((st) => st.colorMode);
  const select = useSession((st) => st.select);
  const built = useMemo(() => {
    if (entity.type === 'run') {
      const c = getConduit(entity.size);
      return { g: buildRunGeometry(entity, c, getPart), system: c.system };
    }
    const p = getPart(entity.partId);
    return { g: buildPartGeometry(p), system: p.systems.length === 1 ? (p.systems[0] ?? 'ANY') : ('ANY' as const) };
  }, [entity]);
  const part = (
    <PartMesh part={built.g} system={built.system} colorMode={colorMode} selected={selected} onClick={() => select(entity.uid)} />
  );
  if (entity.type === 'run') return part;
  const r = entity.rotationDeg;
  const d = Math.PI / 180;
  return (
    <group position={[s(entity.positionMm.x), s(entity.positionMm.y), s(entity.positionMm.z)]} rotation={[r.x * d, r.y * d, r.z * d]}>
      {part}
    </group>
  );
}

export function BimScene({ sceneId }: { sceneId: SceneId }) {
  const scene = getScene(sceneId);
  const features = useSession((st) => st.features);
  const showClearance = useSession((st) => st.showClearance);
  const showHuman = useSession((st) => st.showHumanScale);
  const entities = useSession((st) => st.entities);
  const selection = useSession((st) => st.selection);
  const st = useMemo(() => buildSceneStatic(scene, features), [scene, features]);
  const human = useMemo(() => buildHumanSilhouette(1700), []);
  const { d: D, h: H } = scene.roomMm;
  const humanPos: [number, number, number] = [s(3720), 0, s(Math.min(D - 500, 2300))];

  return (
    <group>
      <Lights />
      {/* 房間外殼 */}
      <mesh geometry={st.room.floor} material={floorMat} />
      <mesh geometry={st.room.walls} material={wallMat} />
      {st.room.outsideFloor && <mesh geometry={st.room.outsideFloor} material={outsideFloorMat} />}
      <lineSegments geometry={st.room.grid} material={getLineMaterial(ROOM_COLORS.grid, false, 0.45)} />
      <lineSegments geometry={st.room.roomEdges} material={getLineMaterial(ROOM_COLORS.grid, false, 0.8)} />
      {st.room.boundaryWall && (
        <>
          <mesh geometry={st.room.boundaryWall.solid} material={boundaryMat} renderOrder={2} />
          <lineSegments geometry={st.room.boundaryWall.edges} material={getLineMaterial(OUTLINE_COLOR)} />
          <Html position={[s(-900), s(2300), s(250)]} center zIndexRange={[10, 0]}>
            <div style={labelStyle}>非防爆區 NX（房外）</div>
          </Html>
          <Html position={[s(600), s(H - 400), s(D / 2)]} center zIndexRange={[10, 0]}>
            <div style={{ ...labelStyle, color: PALETTE.exConduit.band, borderColor: PALETTE.exConduit.band }}>防爆區 EX ｜ 區界牆 X=0（剖切）</div>
          </Html>
        </>
      )}

      {/* 機台、吊架、障礙管、線槽（每色合併） */}
      {st.meshes.map((m, i) => (
        <mesh key={`${m.color}${m.role}${i}`} geometry={m.geometry} material={getMaterial(m.role, m.color)} />
      ))}
      {st.instanced.map((b, i) => (
        <instancedMesh
          key={`inst${i}`}
          args={[b.geometry, getMaterial(b.role, b.color), b.matrices.length]}
          ref={(im) => {
            if (!im) return;
            b.matrices.forEach((m, k) => im.setMatrixAt(k, m));
            im.instanceMatrix.needsUpdate = true;
            im.computeBoundingSphere();
          }}
        />
      ))}
      <lineSegments geometry={st.edges} material={getLineMaterial(OUTLINE_COLOR)} />
      <lineSegments geometry={st.detailLines} material={getLineMaterial(OUTLINE_COLOR, false, 0.8)} />

      {/* 淨空量體（H） */}
      {showClearance && (
        <>
          <mesh geometry={st.clearance.fill} material={getClearanceMaterial()} renderOrder={3} />
          <DashedLines geometry={st.clearance.outline} color={PALETTE.clearance.color} />
        </>
      )}

      {/* 1700 mm 人模（P） */}
      {showHuman && (
        <group position={humanPos}>
          <mesh geometry={human} material={humanMat} renderOrder={4} />
          <Html position={[s(300), s(1700), 0]} center zIndexRange={[10, 0]}>
            <div style={labelStyle}>1700 mm</div>
          </Html>
        </group>
      )}

      {/* 玩家放置的零件與管路 */}
      {entities.map((e) => (
        <EntityView key={e.uid} entity={e} selected={selection === e.uid} />
      ))}
    </group>
  );
}
