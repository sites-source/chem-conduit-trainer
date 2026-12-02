/**
 * [3D BIM Dev] PartGeometry 渲染器：平塗材質＋BIM 輪廓線（EdgesGeometry＋LineSegments）。
 * 重複件以 InstancedMesh 繪製；'pending'（待確認示意包絡）以半透明＋虛線框呈現。
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { EdgesGeometry, InstancedMesh, LineSegments, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import type { ColorModeId } from '../data/palette';
import { PALETTE } from '../data/palette';
import {
  EDGE_THRESHOLD_DEG,
  getLineMaterial,
  getMaterial,
  linesFromMm,
  OUTLINE_COLOR,
  resolveRoleColor,
  s,
  type GeoPiece,
  type PartGeometry,
} from '../core/geometry';
import type { ConduitSystem } from '../types';

export function edgesForPieces(pieces: readonly GeoPiece[], roleFilter: (p: GeoPiece) => boolean): BufferGeometry {
  const arr: number[] = [];
  const v = new Vector3();
  for (const pc of pieces) {
    if (!roleFilter(pc)) continue;
    const e = new EdgesGeometry(pc.geometry, EDGE_THRESHOLD_DEG);
    const pos = e.getAttribute('position');
    for (const m of pc.instances ?? [null]) {
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
        if (m) v.applyMatrix4(m as Matrix4);
        arr.push(v.x / s(1), v.y / s(1), v.z / s(1));
      }
    }
    e.dispose();
  }
  return linesFromMm(arr);
}

function Instanced({ piece, color, material }: { piece: GeoPiece; color: string; material?: Material | undefined }) {
  const ref = useRef<InstancedMesh>(null);
  const count = piece.instances?.length ?? 0;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m || !piece.instances) return;
    piece.instances.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [piece]);
  return <instancedMesh ref={ref} args={[piece.geometry, material ?? getMaterial(piece.role, color), count]} />;
}

export function DashedLines({ geometry, color, opacity = 1 }: { geometry: BufferGeometry; color: string; opacity?: number }) {
  const ref = useRef<LineSegments>(null);
  useLayoutEffect(() => {
    ref.current?.computeLineDistances();
  }, [geometry]);
  return <lineSegments ref={ref} geometry={geometry} material={getLineMaterial(color, true, opacity)} />;
}

export interface PartMeshProps {
  part: PartGeometry;
  system: ConduitSystem | 'ANY';
  colorMode: ColorModeId;
  /** 選取高亮：輪廓改用教學青藍 */
  selected?: boolean;
  onClick?: () => void;
  /** 覆寫全部面材質（鬼影／放置預覽） */
  materialOverride?: Material;
  /** 覆寫輪廓色 */
  outlineColor?: string;
}

export function PartMesh({ part, system, colorMode, selected, onClick, materialOverride, outlineColor }: PartMeshProps) {
  const solidEdges = useMemo(() => edgesForPieces(part.pieces, (p) => p.role !== 'pending'), [part]);
  const pendingEdges = useMemo(() => edgesForPieces(part.pieces, (p) => p.role === 'pending'), [part]);
  const outline = outlineColor ?? (selected ? PALETTE.ghost.color : OUTLINE_COLOR);
  return (
    <group
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      {part.pieces.map((pc, i) => {
        const color = pc.color ?? resolveRoleColor(pc.role, system, colorMode);
        return pc.instances ? (
          <Instanced key={i} piece={pc} color={color} material={materialOverride} />
        ) : (
          <mesh key={i} geometry={pc.geometry} material={materialOverride ?? getMaterial(pc.role, color)} />
        );
      })}
      {solidEdges.getAttribute('position').count > 0 && <lineSegments geometry={solidEdges} material={getLineMaterial(outline)} />}
      {pendingEdges.getAttribute('position').count > 0 && <DashedLines geometry={pendingEdges} color={PALETTE.ghost.color} />}
      {part.lines && <lineSegments geometry={part.lines} material={getLineMaterial(outline)} />}
    </group>
  );
}
