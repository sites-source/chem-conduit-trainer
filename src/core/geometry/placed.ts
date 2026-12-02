/**
 * [3D BIM Dev] T5-1 玩家／參考解答實體的世界座標幾何（純 TS）。
 * - PlacedPart：依 lengthMm 裁切（C 型鋼、全ねじボルト），以 positionMm＋rotationDeg（XYZ 歐拉角）擺放。
 * - ConduitRun：沿中心線掃掠（與 core/bending traceRun 同一套幾何：直管、鞋模彎、DS03 L2＋R＋L2）。
 * - batchEntities：同材質合併成一個幾何並記錄每個實體的三角形範圍，供點選回查 uid（draw calls 與實體數無關）。
 */
import { EdgesGeometry, Euler, Matrix4, Vector3, type BufferGeometry } from 'three';
import { getConduit, getPart } from '../../data/catalog';
import type { ColorModeId } from '../../data/palette';
import type { ConduitRun, ConduitSystem, PartSpec, PlacedEntity, PlacedPart } from '../../types';
import { runCenterline } from './conduit';
import { buildPartGeometry } from './partBuilders';
import { EDGE_THRESHOLD_DEG, linesFromMm, mergeAll, s, sweepTube } from './primitives';
import { buildChannel, buildHangerBolt } from './supports';
import { resolveRoleColor } from './materials';
import type { GeoRole, PartGeometry } from './types';

const lengthCache = new Map<string, PartGeometry>();

/** 考慮裁切長度的零件幾何（只有 channel／hanger-bolt 支援 lengthMm） */
export function buildPlacedPartGeometry(spec: PartSpec, lengthMm?: number): PartGeometry {
  if (lengthMm === undefined || (spec.kind !== 'channel' && spec.kind !== 'hanger-bolt')) return buildPartGeometry(spec);
  const key = `${spec.id}@${lengthMm}`;
  let g = lengthCache.get(key);
  if (!g) {
    g = spec.kind === 'channel' ? buildChannel(spec, lengthMm) : buildHangerBolt(spec, lengthMm);
    g = { ...g, notes: [...g.notes, `裁切長 ${lengthMm}`] };
    lengthCache.set(key, g);
  }
  return g;
}

const D2R = Math.PI / 180;

/** PlacedPart 的局部→世界矩陣（單位已換算） */
export function placedPartMatrix(p: Pick<PlacedPart, 'positionMm' | 'rotationDeg'>): Matrix4 {
  const r = p.rotationDeg;
  return new Matrix4()
    .makeRotationFromEuler(new Euler(r.x * D2R, r.y * D2R, r.z * D2R, 'XYZ'))
    .setPosition(s(p.positionMm.x), s(p.positionMm.y), s(p.positionMm.z));
}

/** 管路幾何：直管／鞋模彎＝'body'；DS03 成品彎段＝'thread'（色帶色，區分成品彎頭） */
export function buildRunSections(run: ConduitRun): PartGeometry {
  const c = getConduit(run.size);
  const { sections } = runCenterline(run, getPart);
  const body: BufferGeometry[] = [];
  const band: BufferGeometry[] = [];
  let n: Vector3 | undefined;
  for (const sec of sections) {
    const r = sweepTube(sec.points, c.odMm / 2, c.idMm / 2, n);
    n = r.endNormal;
    (sec.kind === 'factory-bend' ? band : body).push(r.geometry);
  }
  const pieces: PartGeometry['pieces'] = [];
  if (body.length) pieces.push({ role: 'body', geometry: mergeAll(body) });
  if (band.length) pieces.push({ role: 'thread', geometry: mergeAll(band) });
  return { pieces, pending: [], notes: [] };
}

export interface WorldPiece {
  role: GeoRole;
  color: string;
  geometry: BufferGeometry;
}

export interface EntityWorld {
  uid: string;
  pieces: WorldPiece[];
  /** BIM 輪廓（three unit 座標，扁平陣列） */
  edges: number[];
  /** 待確認包絡的虛線輪廓 */
  pendingEdges: number[];
  /** 細節線（孔位、吊桿軸線） */
  lines: number[];
}

function systemOf(e: PlacedEntity): ConduitSystem | 'ANY' {
  if (e.type === 'run') return getConduit(e.size).system;
  const p = getPart(e.partId);
  return p.systems.length === 1 ? (p.systems[0] ?? 'ANY') : 'ANY';
}

function pushPositions(g: BufferGeometry, m: Matrix4 | null, out: number[]) {
  const pos = g.getAttribute('position');
  if (!pos) return;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    if (m) v.applyMatrix4(m);
    out.push(v.x, v.y, v.z);
  }
}

const worldCache = new WeakMap<PlacedEntity, Map<string, EntityWorld>>();

/** 實體 → 世界座標幾何（依實體物件＋配色模式快取；實體不可變，更新會產生新物件） */
export function entityWorld(e: PlacedEntity, colorMode: ColorModeId): EntityWorld {
  let byMode = worldCache.get(e);
  const hit = byMode?.get(colorMode);
  if (hit) return hit;
  const system = systemOf(e);
  let pg: PartGeometry;
  let m: Matrix4 | null = null;
  try {
    if (e.type === 'run') pg = buildRunSections(e);
    else {
      pg = buildPlacedPartGeometry(getPart(e.partId), e.lengthMm);
      m = placedPartMatrix(e);
    }
  } catch {
    pg = { pieces: [], pending: [], notes: [] };
  }
  const out: EntityWorld = { uid: e.uid, pieces: [], edges: [], pendingEdges: [], lines: [] };
  for (const pc of pg.pieces) {
    const color = pc.color ?? resolveRoleColor(pc.role, system, colorMode);
    const mats = pc.instances && pc.instances.length ? pc.instances.map((im) => (m ? m.clone().multiply(im) : im)) : [m];
    const edge = new EdgesGeometry(pc.geometry, EDGE_THRESHOLD_DEG);
    for (const mx of mats) {
      const g = pc.geometry.clone();
      if (mx) g.applyMatrix4(mx);
      out.pieces.push({ role: pc.role, color, geometry: g });
      pushPositions(edge, mx, pc.role === 'pending' ? out.pendingEdges : out.edges);
    }
    edge.dispose();
  }
  if (pg.lines) pushPositions(pg.lines, m, out.lines);
  if (!byMode) {
    byMode = new Map();
    worldCache.set(e, byMode);
  }
  byMode.set(colorMode, out);
  return out;
}

export interface EntityBatch {
  role: GeoRole;
  color: string;
  geometry: BufferGeometry;
  /** 三角形索引範圍 → uid（faceIndex ∈ [start, start+count)） */
  ranges: { uid: string; start: number; count: number }[];
}

export interface EntityBatches {
  batches: EntityBatch[];
  edges: BufferGeometry;
  pendingEdges: BufferGeometry;
  lines: BufferGeometry;
}

const toLines = (arr: number[]) => linesFromMm(arr.map((x) => x / s(1)));

/** 合併多個實體：每種 (role,color) 一個幾何＋全部輪廓一條線 */
export function batchEntities(entities: readonly PlacedEntity[], colorMode: ColorModeId): EntityBatches {
  const groups = new Map<string, { role: GeoRole; color: string; geos: BufferGeometry[]; ranges: EntityBatch['ranges']; tri: number }>();
  const edges: number[] = [];
  const pending: number[] = [];
  const lines: number[] = [];
  for (const e of entities) {
    const w = entityWorld(e, colorMode);
    for (const pc of w.pieces) {
      const k = `${pc.role}|${pc.color}`;
      const g = groups.get(k) ?? { role: pc.role, color: pc.color, geos: [], ranges: [], tri: 0 };
      const count = (pc.geometry.index ? pc.geometry.index.count : (pc.geometry.getAttribute('position')?.count ?? 0)) / 3;
      g.geos.push(pc.geometry);
      g.ranges.push({ uid: e.uid, start: g.tri, count });
      g.tri += count;
      groups.set(k, g);
    }
    edges.push(...w.edges);
    pending.push(...w.pendingEdges);
    lines.push(...w.lines);
  }
  return {
    batches: [...groups.values()].map((g) => ({ role: g.role, color: g.color, geometry: mergeAll(g.geos), ranges: g.ranges })),
    edges: toLines(edges),
    pendingEdges: toLines(pending),
    lines: toLines(lines),
  };
}

/** faceIndex → uid */
export function uidAtFace(batch: Pick<EntityBatch, 'ranges'>, faceIndex: number): string | null {
  for (const r of batch.ranges) if (faceIndex >= r.start && faceIndex < r.start + r.count) return r.uid;
  return null;
}
