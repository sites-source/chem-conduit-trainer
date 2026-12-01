/**
 * [3D BIM Dev] T2-2 電線管幾何：直管、RSG 現場彎管（CACTUS 鞋模 R）、管路（ConduitRun）掃掠。
 * 只使用 ConduitSpec／BenderShoeSpec／PartSpec 中的型錄值。
 */
import { Vector3 } from 'three';
import type { BenderShoeSpec, ConduitRun, ConduitSpec, PartSpec } from '../../../types';
import { arcPath, ARC_SEGMENTS, mergeAll, sweepTube, tubeX, type PathPoint } from '../primitives';
import type { PartGeometry } from '../types';

/** 直管：沿 +X，置中（−L/2..L/2），外徑 OD、內徑 ID（OD−2t） */
export function buildConduitStraight(spec: ConduitSpec, lengthMm: number): PartGeometry {
  return {
    pieces: [{ role: 'body', geometry: tubeX(spec.odMm / 2, spec.idMm / 2, -lengthMm / 2, lengthMm / 2) }],
    pending: [],
    notes: [`${spec.model}：OD ${spec.odMm}／t ${spec.wallMm}；定尺 ${spec.stockLengthMm}（預覽段長 ${lengthMm}）`],
  };
}

/**
 * RSG 現場彎管：起點在原點、切向 +X、向 +Y 彎，中心半徑＝鞋模 R（Gate 1 R6），彎弧 8 段。
 */
export function buildRsgFieldBend(spec: ConduitSpec, shoe: BenderShoeSpec, angleDeg: number): PartGeometry {
  if (spec.system !== 'RSG' || shoe.size !== spec.id) throw new Error(`shoe ${shoe.id} does not fit ${spec.id}`);
  const path = arcPath(new Vector3(), new Vector3(1, 0, 0), new Vector3(0, 1, 0), shoe.centerRadiusMm, angleDeg, ARC_SEGMENTS);
  const { geometry } = sweepTube(path, spec.odMm / 2, spec.idMm / 2, new Vector3(0, 1, 0));
  return {
    pieces: [{ role: 'body', geometry }],
    pending: [],
    notes: [`${shoe.id}：中心 R ${shoe.centerRadiusMm}；${angleDeg}°`],
  };
}

export interface RunPathResult {
  /** 中心線各段（每段獨立掃掠，避免直管被細分） */
  sections: { points: PathPoint[]; kind: 'straight' | 'bend' | 'factory-bend' }[];
  end: { p: Vector3; t: Vector3 };
}

/**
 * ConduitRun → 中心線（mm）。factory-bend（DS03）依型錄 L2＋90° R＋L2 展開。
 * 純幾何展開；吸附與合法性由 core/snapping、core/validator 負責。
 */
export function runCenterline(run: ConduitRun, getPart: (id: string) => PartSpec): RunPathResult {
  let p = new Vector3(run.startMm.x, run.startMm.y, run.startMm.z);
  let t = new Vector3(run.startDir.x, run.startDir.y, run.startDir.z).normalize();
  const sections: RunPathResult['sections'] = [];
  const straight = (len: number) => {
    const q = p.clone().add(t.clone().multiplyScalar(len));
    sections.push({ kind: 'straight', points: [{ p: p.clone(), t: t.clone() }, { p: q, t: t.clone() }] });
    p = q;
  };
  const bend = (R: number, deg: number, toward: Vector3, kind: 'bend' | 'factory-bend') => {
    const tw = toward.clone().sub(t.clone().multiplyScalar(toward.dot(t)));
    if (tw.lengthSq() < 1e-12) throw new Error('bend towardDir must not be parallel to travel direction');
    tw.normalize();
    const pts = arcPath(p, t, tw, R, deg, ARC_SEGMENTS);
    sections.push({ kind, points: pts });
    const last = pts[pts.length - 1] as PathPoint;
    p = last.p.clone();
    t = last.t.clone();
  };
  for (const seg of run.segments) {
    if (seg.kind === 'straight') straight(seg.lengthMm);
    else if (seg.kind === 'bend') bend(seg.radiusMm, seg.angleDeg, new Vector3(seg.towardDir.x, seg.towardDir.y, seg.towardDir.z), 'bend');
    else {
      const part = getPart(seg.partId);
      const R = part.dims.centerRadiusMm;
      const L2 = part.dims.legLengthMm;
      if (R === undefined || L2 === undefined) throw new Error(`${seg.partId} is not a normal bend`);
      straight(L2);
      bend(R, 90, new Vector3(seg.towardDir.x, seg.towardDir.y, seg.towardDir.z), 'factory-bend');
      straight(L2);
    }
  }
  return { sections, end: { p, t } };
}

/** 管路幾何（世界座標，已換算單位）；factory-bend 段以管徑呈現中心線位置 */
export function buildRunGeometry(run: ConduitRun, conduit: ConduitSpec, getPart: (id: string) => PartSpec): PartGeometry {
  const { sections } = runCenterline(run, getPart);
  const geos = [];
  let normal: Vector3 | undefined;
  for (const sec of sections) {
    const r = sweepTube(sec.points, conduit.odMm / 2, conduit.idMm / 2, normal);
    normal = r.endNormal;
    geos.push(r.geometry);
  }
  return { pieces: [{ role: 'body', geometry: mergeAll(geos) }], pending: [], notes: [] };
}
