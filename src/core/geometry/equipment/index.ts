/**
 * [3D BIM Dev] T2-4 機台幾何：依 EquipmentSpec.solids（AABB）建立平塗量體、細節線、端口標記與淨空量體。
 */
import { BoxGeometry, CylinderGeometry, EdgesGeometry, Matrix4, Vector3, type BufferGeometry } from 'three';
import { SOLID_STYLE, type SolidColorKey } from '../../../data/equipment';
import { PALETTE } from '../../../data/palette';
import type { ClearanceVolume, EquipmentPlacement, EquipmentSpec, SolidPart } from '../../../types';
import { boxMm, linesFromMm, mergeAll, normalizeGeo, rectShape, s, sheet, tubeX } from '../primitives';
import type { GeoPiece, PartGeometry } from '../types';

/** 三色燈塔示意色（教學示意，非型錄）：紅＝違規色、黃＝淨空琥珀、綠 */
export const SIGNAL_TOWER_COLORS = [PALETTE.violation, PALETTE.clearance.color, '#16A34A'] as const;

export function solidColor(key: SolidColorKey): string {
  switch (key) {
    case 'pp':
      return PALETTE.machine.pp;
    case 'sus':
    case 'frame':
      return PALETTE.machine.sus;
    case 'exhaust':
      return PALETTE.exhaust;
    case 'signal':
      return PALETTE.violation;
  }
}

function yCylinder(a: SolidPart['aabb']): BufferGeometry {
  const r = Math.min(a.max.x - a.min.x, a.max.z - a.min.z) / 2;
  const g = tubeX(r, 0, a.min.y, a.max.y);
  // X 軸圓柱 → Y 軸（繞 Z 轉 +90°），再平移到 AABB 中心
  g.applyMatrix4(new Matrix4().makeRotationZ(Math.PI / 2));
  g.translate(s((a.min.x + a.max.x) / 2), 0, s((a.min.z + a.max.z) / 2));
  return g;
}

function openBox(a: SolidPart['aabb']): BufferGeometry {
  const { min, max } = a;
  const W = max.x - min.x;
  const H = max.y - min.y;
  const D = max.z - min.z;
  const planes: BufferGeometry[] = [];
  const X = new Vector3(1, 0, 0);
  const Y = new Vector3(0, 1, 0);
  const Z = new Vector3(0, 0, 1);
  const place = (o: Vector3, u: Vector3, v: Vector3, w: number, h: number) => {
    const m = new Matrix4().makeBasis(u, v, new Vector3().crossVectors(u, v)).setPosition(s(o.x), s(o.y), s(o.z));
    planes.push(sheet(rectShape(0, 0, w, h), m));
  };
  place(new Vector3(min.x, min.y, min.z), X, Z, W, D); // 底
  place(new Vector3(min.x, min.y, min.z), X, Y, W, H); // 後
  place(new Vector3(min.x, min.y, max.z), X, Y, W, H); // 前
  place(new Vector3(min.x, min.y, min.z), Z, Y, D, H); // 左
  place(new Vector3(max.x, min.y, min.z), Z, Y, D, H); // 右
  return mergeAll(planes);
}

export interface EquipmentGeometry extends PartGeometry {
  /** 端口標記線（法向 150mm 箭桿） */
  portLines: BufferGeometry;
}

/** 機台局部座標幾何。features[key]===false 的可選特徵不產生幾何（也不列入碰撞） */
export function buildEquipmentGeometry(spec: EquipmentSpec, features: Readonly<Record<string, boolean>> = {}): EquipmentGeometry {
  const style = SOLID_STYLE[spec.id] ?? {};
  const byColor = new Map<string, { role: GeoPiece['role']; geos: BufferGeometry[] }>();
  const add = (color: string, role: GeoPiece['role'], g: BufferGeometry) => {
    const k = `${color}|${role}`;
    const e = byColor.get(k) ?? { role, geos: [] };
    e.geos.push(g);
    byColor.set(k, e);
  };
  const lines: number[] = [];
  for (const sp of spec.solids) {
    if (sp.optionalFeature && !isFeatureOn(spec, sp.optionalFeature, features)) continue;
    const st = style[sp.id] ?? { shape: 'box', color: spec.kind === 'VMB_RACK' ? 'frame' : 'pp' };
    const a = sp.aabb;
    if (st.color === 'signal') {
      // 三色燈：沿高度三等分
      const h = (a.max.y - a.min.y) / 3;
      SIGNAL_TOWER_COLORS.forEach((c, i) => {
        add(c, 'body', yCylinder({ min: { ...a.min, y: a.max.y - (i + 1) * h }, max: { ...a.max, y: a.max.y - i * h } }));
      });
      continue;
    }
    const color = solidColor(st.color);
    if (st.shape === 'cylinder-y') add(color, 'body', yCylinder(a));
    else if (st.shape === 'open-box') add(color, 'sheet', openBox(a));
    else add(color, 'body', boxMm(a.min.x, a.min.y, a.min.z, a.max.x, a.max.y, a.max.z));
  }
  // CDS 雙開前門分割線
  if (spec.kind === 'CDS') {
    const cab = spec.solids.find((x) => x.id === 'cabinet');
    if (cab) {
      const z = cab.aabb.max.z + 0.5;
      const xm = (cab.aabb.min.x + cab.aabb.max.x) / 2;
      lines.push(xm, cab.aabb.min.y + 50, z, xm, cab.aabb.max.y - 50, z);
      lines.push(cab.aabb.min.x + 50, cab.aabb.min.y + 50, z, cab.aabb.max.x - 50, cab.aabb.min.y + 50, z);
      lines.push(cab.aabb.min.x + 50, cab.aabb.max.y - 50, z, cab.aabb.max.x - 50, cab.aabb.max.y - 50, z);
      lines.push(cab.aabb.min.x + 50, cab.aabb.min.y + 50, z, cab.aabb.min.x + 50, cab.aabb.max.y - 50, z);
      lines.push(cab.aabb.max.x - 50, cab.aabb.min.y + 50, z, cab.aabb.max.x - 50, cab.aabb.max.y - 50, z);
    }
  }
  const pieces: GeoPiece[] = [...byColor.entries()].map(([k, v]) => ({ role: v.role, color: k.split('|')[0] as string, geometry: mergeAll(v.geos) }));
  const pl: number[] = [];
  for (const p of spec.ports) {
    const a = p.positionMm;
    const n = p.normal;
    pl.push(a.x, a.y, a.z, a.x + n.x * 150, a.y + n.y * 150, a.z + n.z * 150);
    const u = p.up;
    pl.push(a.x - u.x * 40, a.y - u.y * 40, a.z - u.z * 40, a.x + u.x * 40, a.y + u.y * 40, a.z + u.z * 40);
  }
  return {
    pieces,
    ...(lines.length ? { lines: linesFromMm(lines) } : {}),
    portLines: linesFromMm(pl),
    pending: [],
    notes: [],
  };
}

export function isFeatureOn(spec: EquipmentSpec, key: string, features: Readonly<Record<string, boolean>>): boolean {
  const v = features[key];
  if (v !== undefined) return v;
  return spec.optionalFeatures?.find((f) => f.key === key)?.defaultOn ?? true;
}

/**
 * 門掃掠扇區的 theta 範圍（CylinderGeometry：x=r·sinθ、z=r·cosθ）。
 * 約定（同 core/collision）：開門方向＝closedDir 繞 +Y 以右手定則旋轉 sweepDeg；繞 +Y 轉 φ 等於 θ+φ。
 */
export function doorSweepTheta(c: Extract<ClearanceVolume, { kind: 'door-swing' }>): { start: number; length: number } {
  const thC = Math.atan2(c.closedDir.x, c.closedDir.z);
  const phi = (c.sweepDeg * Math.PI) / 180;
  return { start: Math.min(thC, thC + phi), length: Math.abs(phi) };
}

/** 淨空量體（機台局部座標）：fill＝半透明面；outline＝虛線框 */
export function buildClearanceGeometry(spec: EquipmentSpec): { fill: BufferGeometry; outline: BufferGeometry } {
  const fills: BufferGeometry[] = [];
  const outlines: BufferGeometry[] = [];
  for (const c of spec.clearances) {
    let g: BufferGeometry;
    if (c.kind === 'box') {
      const { min, max } = c.aabb;
      g = new BoxGeometry(s(max.x - min.x), s(max.y - min.y), s(max.z - min.z));
      g.translate(s((min.x + max.x) / 2), s((min.y + max.y) / 2), s((min.z + max.z) / 2));
    } else {
      const th = doorSweepTheta(c);
      g = new CylinderGeometry(s(c.radiusMm), s(c.radiusMm), s(c.heightMm), 8, 1, false, th.start, th.length);
      g.translate(s(c.hingeMm.x), s(c.hingeMm.y + c.heightMm / 2), s(c.hingeMm.z));
    }
    outlines.push(new EdgesGeometry(g, 20));
    fills.push(normalizeGeo(g));
  }
  return { fill: mergeAll(fills), outline: linesMerge(outlines) };
}

function linesMerge(list: BufferGeometry[]): BufferGeometry {
  const arr: number[] = [];
  for (const g of list) {
    const p = g.getAttribute('position');
    if (!p) continue;
    for (let i = 0; i < p.count; i++) arr.push(p.getX(i) / s(1), p.getY(i) / s(1), p.getZ(i) / s(1));
  }
  return linesFromMm(arr);
}

/** 場景擺放矩陣（mm→unit，含繞 Y 旋轉） */
export function placementMatrix(p: Pick<EquipmentPlacement, 'originMm' | 'rotationYDeg'>): Matrix4 {
  return new Matrix4()
    .makeRotationY((p.rotationYDeg * Math.PI) / 180)
    .setPosition(s(p.originMm.x), s(p.originMm.y), s(p.originMm.z));
}
