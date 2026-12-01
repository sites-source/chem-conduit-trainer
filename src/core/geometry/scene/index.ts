/**
 * [3D BIM Dev] T2-1／T2-4 場景靜態幾何（純 TS）。把整個場景合併成「每色一個 Mesh＋一條輪廓線」，
 * 重複件（吊架橫擔、子桁）以 InstancedMesh 描述，確保 draw calls ≤ 120、三角形 ≤ 80k。
 */
import { EdgesGeometry, Matrix4, Shape, Vector3, type BufferGeometry } from 'three';
import { getPart, PARTS } from '../../../data/catalog';
import { getEquipment } from '../../../data/equipment';
import { OBSTACLE_COLORS } from '../../../data/palette';
import type { PartSpec, SceneConfig } from '../../../types';
import { buildClearanceGeometry, buildEquipmentGeometry, placementMatrix } from '../equipment';
import { dim } from '../fittings';
import { boxMm, EDGE_THRESHOLD_DEG, linesFromMm, mergeAll, rectShape, s, sheet, tubeX } from '../primitives';
import { buildTrapezeHanger } from '../supports';
import { buildRackLayout } from '../tray';
import type { GeoRole } from '../types';

/** 房間外殼色（場景環境色，非實物資料；無漸層） */
export const ROOM_COLORS = {
  floor: '#FAFBFC',
  wall: '#E9EDF1',
  outsideFloor: '#EEF2F6',
  boundaryWall: '#CBD5E1',
  grid: '#94A3B8',
} as const;

export interface ColoredMesh {
  color: string;
  role: GeoRole;
  geometry: BufferGeometry;
}
export interface InstancedBatch extends ColoredMesh {
  matrices: Matrix4[];
}

export interface SceneStatic {
  meshes: ColoredMesh[];
  instanced: InstancedBatch[];
  /** BIM 輪廓（#334155），含 instanced 件 */
  edges: BufferGeometry;
  /** 吊りボルト軸線＋機台細節線＋端口標記 */
  detailLines: BufferGeometry;
  clearance: { fill: BufferGeometry; outline: BufferGeometry };
  room: {
    floor: BufferGeometry;
    outsideFloor?: BufferGeometry;
    walls: BufferGeometry;
    grid: BufferGeometry;
    roomEdges: BufferGeometry;
    boundaryWall?: { solid: BufferGeometry; edges: BufferGeometry };
  };
  /** 吊架站位 X（mm）與選用的 D1T */
  trapeze: { stationsMm: number[]; partId: string };
}

/** 依層寬選最小適用的 D1T（rackWidth ≥ 層寬） */
export function pickTrapeze(widthMm: number): PartSpec {
  const list = PARTS.filter((p) => p.kind === 'trapeze-hanger').sort((a, b) => dim(a, 'rackWidthMm') - dim(b, 'rackWidthMm'));
  const hit = list.find((p) => dim(p, 'rackWidthMm') >= widthMm) ?? list[list.length - 1];
  if (!hit) throw new Error('no trapeze hanger in catalog');
  return hit;
}

export function trapezeStations(roomW: number, spacing: number): number[] {
  const n = Math.ceil(roomW / spacing);
  const start = (roomW - (n - 1) * spacing) / 2;
  return Array.from({ length: n }, (_, i) => start + i * spacing);
}

function transformedEdges(g: BufferGeometry, matrices: readonly Matrix4[] | null, out: number[]) {
  const e = new EdgesGeometry(g, EDGE_THRESHOLD_DEG);
  const p = e.getAttribute('position');
  const v = new Vector3();
  for (const m of matrices ?? [null]) {
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i));
      if (m) v.applyMatrix4(m);
      out.push(v.x, v.y, v.z);
    }
  }
}

function unitLines(arr: number[]): BufferGeometry {
  return linesFromMm(arr.map((x) => x / s(1)));
}

/**
 * 建立場景靜態幾何。features 鍵為 `<instanceId>/<featureKey>`（同 store.features）。
 */
export function buildSceneStatic(scene: SceneConfig, features: Readonly<Record<string, boolean>> = {}): SceneStatic {
  const { w: W, d: D, h: H } = scene.roomMm;
  const byColor = new Map<string, ColoredMesh & { list: BufferGeometry[] }>();
  const add = (color: string, role: GeoRole, g: BufferGeometry) => {
    const k = `${color}|${role}`;
    const e = byColor.get(k) ?? { color, role, geometry: g, list: [] };
    e.list.push(g);
    byColor.set(k, e);
  };
  const instanced: InstancedBatch[] = [];
  const edgeArr: number[] = [];
  const detail: number[] = [];
  const clearFills: BufferGeometry[] = [];
  const clearLines: number[] = [];

  // ── 機台 ──
  for (const pl of scene.placements) {
    const spec = getEquipment(pl.equipmentId);
    const local: Record<string, boolean> = {};
    for (const f of spec.optionalFeatures ?? []) {
      const v = features[`${pl.instanceId}/${f.key}`];
      if (v !== undefined) local[f.key] = v;
    }
    const eg = buildEquipmentGeometry(spec, local);
    const m = placementMatrix(pl);
    for (const pc of eg.pieces) {
      const g = pc.geometry.clone().applyMatrix4(m);
      add(pc.color ?? '#EAECEF', pc.role, g);
      transformedEdges(g, null, edgeArr);
    }
    for (const lg of [eg.lines, eg.portLines]) {
      if (!lg) continue;
      const c = lg.clone().applyMatrix4(m);
      const p = c.getAttribute('position');
      for (let i = 0; i < p.count; i++) detail.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    const cl = buildClearanceGeometry(spec);
    if ((cl.fill.getAttribute('position')?.count ?? 0) > 0) {
      clearFills.push(cl.fill.clone().applyMatrix4(m));
      const o = cl.outline.clone().applyMatrix4(m).getAttribute('position');
      for (let i = 0; i < o.count; i++) clearLines.push(o.getX(i), o.getY(i), o.getZ(i));
    }
  }

  // ── 門型吊架（各層，每 trapezeSpacing 一站；W3/8 吊桿共用）──
  const stations = trapezeStations(W, scene.trapezeSpacingMm);
  const zFrom = Math.min(...scene.tiers.map((t) => t.zFromMm));
  const zTo = Math.max(...scene.tiers.map((t) => t.zToMm));
  const trap = pickTrapeze(zTo - zFrom);
  const trapGeo = buildTrapezeHanger(trap);
  const tH = dim(trap, 'sectionHeightMm');
  const zc = (zFrom + zTo) / 2;
  const matrices: Matrix4[] = [];
  for (const tier of scene.tiers) {
    for (const x of stations) {
      matrices.push(new Matrix4().makeRotationY(Math.PI / 2).setPosition(s(x), s(tier.trapezeTopYMm - tH), s(zc)));
    }
  }
  const trapPiece = trapGeo.pieces[0];
  if (trapPiece) {
    instanced.push({ color: '#B8C0C8', role: 'support', geometry: trapPiece.geometry, matrices });
    transformedEdges(trapPiece.geometry, matrices, edgeArr);
  }
  const pitch = dim(trap, 'boltPitchMm');
  const lowest = Math.min(...scene.tiers.map((t) => t.trapezeTopYMm)) - tH;
  for (const x of stations) for (const z of [zc - pitch / 2, zc + pitch / 2]) detail.push(x, lowest, z, x, H, z);

  // ── 障礙管（沿 X）──
  for (const ob of scene.obstacles) {
    const g = tubeX(ob.odMm / 2, 0, ob.xFromMm, ob.xToMm);
    g.translate(0, s(ob.centerYMm), s(ob.centerZMm));
    add(OBSTACLE_COLORS[ob.paletteKey], 'body', g);
    transformedEdges(g, null, edgeArr);
  }

  // ── QR 線槽（僅 NX）──
  if (scene.cableRack) {
    const rack = getPart(scene.cableRack.partId);
    const lay = buildRackLayout(rack, scene.cableRack.xFromMm, scene.cableRack.xToMm);
    const t = new Matrix4().makeTranslation(0, s(scene.cableRack.bottomYMm), s(scene.cableRack.zFromMm + dim(rack, 'widthMm') / 2));
    const rails = lay.rails.geometry.clone().applyMatrix4(t);
    add('#B8C0C8', 'support', rails);
    transformedEdges(rails, null, edgeArr);
    const rm = (lay.rungs.instances ?? []).map((m) => t.clone().multiply(m));
    instanced.push({ color: '#B8C0C8', role: 'support', geometry: lay.rungs.geometry, matrices: rm });
    transformedEdges(lay.rungs.geometry, rm, edgeArr);
  }

  // ── 房間外殼 ──
  const X = new Vector3(1, 0, 0);
  const Y = new Vector3(0, 1, 0);
  const Z = new Vector3(0, 0, 1);
  const plane = (o: Vector3, u: Vector3, v: Vector3, w: number, h: number) =>
    sheet(rectShape(0, 0, w, h), new Matrix4().makeBasis(u, v, new Vector3().crossVectors(u, v)).setPosition(s(o.x), s(o.y), s(o.z)));
  // 法向朝房內（單面材質：自房外觀看自動剔除，形成剖切視覺）
  const floor = plane(new Vector3(0, 0, D), X, Z.clone().negate(), W, D);
  const wallList = [
    plane(new Vector3(0, 0, 0), X, Y, W, H), // 背 +Z
    plane(new Vector3(W, 0, D), X.clone().negate(), Y, W, H), // 前 −Z
    plane(new Vector3(W, 0, 0), Z, Y, D, H), // 右 −X
    plane(new Vector3(0, H, 0), X, Z, W, D), // 天花板 −Y
  ];
  if (!scene.boundaryWall) wallList.push(plane(new Vector3(0, 0, D), Z.clone().negate(), Y, D, H)); // 左 +X
  const grid: number[] = [];
  for (let x = 0; x <= W + 1e-6; x += scene.floorTileMm) grid.push(x, 1, 0, x, 1, D);
  for (let z = 0; z <= D + 1e-6; z += scene.floorTileMm) grid.push(0, 1, z, W, 1, z);
  const roomEdges = linesFromMm([
    0, 0, 0, W, 0, 0, W, 0, 0, W, 0, D, W, 0, D, 0, 0, D, 0, 0, D, 0, 0, 0,
    0, H, 0, W, H, 0, W, H, 0, W, H, D, W, H, D, 0, H, D, 0, H, D, 0, H, 0,
    0, 0, 0, 0, H, 0, W, 0, 0, W, H, 0, W, 0, D, W, H, D, 0, 0, D, 0, H, D,
  ]);
  let boundaryWall: SceneStatic['room']['boundaryWall'];
  let outsideFloor: BufferGeometry | undefined;
  if (scene.boundaryWall) {
    const { xMm, thicknessMm } = scene.boundaryWall;
    const g = boxMm(xMm - thicknessMm, 0, 0, xMm, H, D);
    boundaryWall = { solid: g, edges: new EdgesGeometry(g) };
    const outW = 1500;
    outsideFloor = plane(new Vector3(xMm - thicknessMm - outW, 0, D), X, Z.clone().negate(), outW, D);
    for (let x = xMm - thicknessMm; x >= xMm - thicknessMm - outW - 1e-6; x -= scene.floorTileMm) grid.push(x, 1, 0, x, 1, D);
    for (let z = 0; z <= D + 1e-6; z += scene.floorTileMm) grid.push(xMm - thicknessMm - outW, 1, z, xMm - thicknessMm, 1, z);
  }

  const meshes: ColoredMesh[] = [...byColor.values()].map((e) => ({ color: e.color, role: e.role, geometry: mergeAll(e.list) }));
  return {
    meshes,
    instanced,
    edges: unitLines(edgeArr),
    detailLines: linesFromMm(detail),
    clearance: { fill: mergeAll(clearFills), outline: unitLines(clearLines) },
    room: {
      floor,
      ...(outsideFloor ? { outsideFloor } : {}),
      walls: mergeAll(wallList),
      grid: linesFromMm(grid),
      roomEdges,
      ...(boundaryWall ? { boundaryWall } : {}),
    },
    trapeze: { stationsMm: stations, partId: trap.id },
  };
}

/** 1700 mm 人體比例尺（平面剪影，教學輔助；面向 +Z），腳底在原點 */
export function buildHumanSilhouette(heightMm = 1700): BufferGeometry {
  const k = heightMm / 1700;
  const pts: [number, number][] = [
    [-90, 0], [-40, 0], [-20, 780], [20, 780], [40, 0], [90, 0], [80, 820], [230, 860], [250, 1380],
    [190, 1400], [180, 1050], [150, 1420], [60, 1460], [-60, 1460], [-150, 1420], [-180, 1050], [-190, 1400], [-250, 1380], [-230, 860], [-80, 820],
  ];
  const body = new Shape();
  pts.forEach(([u, v], i) => (i === 0 ? body.moveTo(s(u * k), s(v * k)) : body.lineTo(s(u * k), s(v * k))));
  body.closePath();
  const head = new Shape();
  head.absarc(0, s(1590 * k), s(110 * k), 0, Math.PI * 2, false);
  const m = new Matrix4();
  return mergeAll([sheet(body, m), sheet(head, m)]);
}
