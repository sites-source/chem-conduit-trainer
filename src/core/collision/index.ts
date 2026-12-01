/**
 * T3-3 碰撞與淨空（純 TS ＋ three／three-mesh-bvh，無 React）。
 * - 硬碰撞：CollisionWorld.checkHard（BVH＋SDF，回報穿透深度與接觸點）
 * - 軟淨空：化學管 keepout（表面距 ≥ 規則檔 chemicalClearanceMm）、開門扇區、桶車通道 box
 */
import { getConduit } from '../../data/catalog';
import type {
  AabbMm,
  ClearanceVolume,
  ConduitRun,
  EquipmentPlacement,
  Mm,
  ObstaclePipe,
  RuleSet,
  SolidPart,
  Vec3Mm,
} from '../../types';
import { traceRun } from '../bending';
import { add, v3 } from '../bending/vec';
import type { CollisionSolid } from './bvh';
import { type CollisionShape, clearanceShape, shapeDistance } from './shapes';

export * from './bvh';
export * from './shapes';

// ───────────────────────── 建立 solid ─────────────────────────

/** 管路 → tube solid（半徑＝catalog OD/2） */
export function runSolid(run: ConduitRun): CollisionSolid {
  return {
    id: run.uid,
    ownerUid: run.uid,
    shape: { kind: 'tube', points: traceRun(run).points, radiusMm: getConduit(run.size).odMm / 2 },
  };
}

/** 管架障礙管（沿 X）→ cylinder solid */
export function obstacleSolid(pipe: ObstaclePipe): CollisionSolid {
  return {
    id: pipe.id,
    label: pipe.label.zhTW,
    shape: {
      kind: 'cylinder',
      a: v3(pipe.xFromMm, pipe.centerYMm, pipe.centerZMm),
      b: v3(pipe.xToMm, pipe.centerYMm, pipe.centerZMm),
      radiusMm: pipe.odMm / 2,
    },
  };
}

export function boxSolid(id: string, aabb: AabbMm, label?: string, ownerUid?: string): CollisionSolid {
  const s: CollisionSolid = { id, shape: { kind: 'box', aabb } };
  if (label !== undefined) s.label = label;
  if (ownerUid !== undefined) s.ownerUid = ownerUid;
  return s;
}

function rotYPoint(p: Vec3Mm, deg: number): Vec3Mm {
  const r = (deg * Math.PI) / 180;
  const c = Math.round(Math.cos(r) * 1e12) / 1e12;
  const s = Math.round(Math.sin(r) * 1e12) / 1e12;
  return { x: c * p.x + s * p.z, y: p.y, z: -s * p.x + c * p.z };
}

/** 機台局部 AABB → 世界 AABB（旋轉 0/90/180/270 仍為軸對齊） */
export function aabbToWorld(aabb: AabbMm, placement: EquipmentPlacement): AabbMm {
  const a = add(placement.originMm, rotYPoint(aabb.min, placement.rotationYDeg));
  const b = add(placement.originMm, rotYPoint(aabb.max, placement.rotationYDeg));
  return {
    min: v3(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z)),
    max: v3(Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)),
  };
}

/** 機台 SolidPart → 世界 box solid（id＝`<instanceId>/<solidId>`） */
export function equipmentSolidToWorld(part: SolidPart, placement: EquipmentPlacement): CollisionSolid {
  return boxSolid(`${placement.instanceId}/${part.id}`, aabbToWorld(part.aabb, placement), part.label.zhTW, placement.instanceId);
}

/** 機台局部淨空量體 → 世界座標（掃掠方向在繞 Y 旋轉下不變） */
export function clearanceToWorld(vol: ClearanceVolume, placement: EquipmentPlacement): ClearanceVolume {
  const id = `${placement.instanceId}/${vol.id}`;
  if (vol.kind === 'box') return { ...vol, id, aabb: aabbToWorld(vol.aabb, placement) };
  return {
    ...vol,
    id,
    hingeMm: add(placement.originMm, rotYPoint(vol.hingeMm, placement.rotationYDeg)),
    closedDir: rotYPoint(vol.closedDir, placement.rotationYDeg),
  };
}

// ───────────────────────── 軟淨空 ─────────────────────────

export interface ClearanceCheck {
  volumeId: string;
  kind: 'keepout' | 'door-swing' | 'box';
  label?: string;
  /** keepout：表面距；量體：帶號距離（負＝侵入深度） */
  distanceMm: Mm;
  requiredMm: Mm;
  ok: boolean;
  /** probe 上最接近點（飛鏡用） */
  pointMm: Vec3Mm;
  ruleKey?: string;
}

/** keepout 門檻：ruleKey 對應規則檔數值優先，否則用場景 marginMm */
export function keepoutRequiredMm(pipe: ObstaclePipe, ruleSet?: RuleSet): Mm | null {
  if (!pipe.keepout) return null;
  if (ruleSet && pipe.keepout.ruleKey === 'chemicalClearanceMm') return ruleSet.chemicalClearanceMm;
  return pipe.keepout.marginMm;
}

/** 化學管安全距離：表面距 < 規定值 → ok=false；無 keepout 的障礙管回傳 null */
export function checkKeepout(probe: CollisionShape, pipe: ObstaclePipe, ruleSet?: RuleSet): ClearanceCheck | null {
  const required = keepoutRequiredMm(pipe, ruleSet);
  if (required === null) return null;
  const d = shapeDistance(probe, obstacleSolid(pipe).shape);
  return {
    volumeId: pipe.id,
    kind: 'keepout',
    label: pipe.label.zhTW,
    distanceMm: d.distanceMm,
    requiredMm: required,
    ok: d.distanceMm >= required,
    pointMm: d.pointMm,
    ruleKey: pipe.keepout!.ruleKey,
  };
}

/** 任意剛體的表面安全距離（例：垂直化學立管）；requiredMm 由呼叫端自規則檔讀入 */
export function checkSolidKeepout(probe: CollisionShape, solid: CollisionSolid, requiredMm: Mm, ruleKey = 'chemicalClearanceMm'): ClearanceCheck {
  const d = shapeDistance(probe, solid.shape);
  const c: ClearanceCheck = { volumeId: solid.id, kind: 'keepout', distanceMm: d.distanceMm, requiredMm, ok: d.distanceMm >= requiredMm, pointMm: d.pointMm, ruleKey };
  if (solid.label !== undefined) c.label = solid.label;
  return c;
}

/** 動態淨空量體侵入：帶號距離 < 0 → 侵入（表面相貼視為未侵入） */
export function checkClearanceVolume(probe: CollisionShape, vol: ClearanceVolume, toleranceMm: Mm = 0.5): ClearanceCheck {
  const d = shapeDistance(probe, clearanceShape(vol));
  return {
    volumeId: vol.id,
    kind: vol.kind === 'box' ? 'box' : 'door-swing',
    label: vol.label.zhTW,
    distanceMm: d.distanceMm,
    requiredMm: 0,
    ok: d.distanceMm >= -toleranceMm,
    pointMm: d.pointMm,
  };
}

export interface SoftClearanceInput {
  obstacles?: readonly ObstaclePipe[];
  volumes?: readonly ClearanceVolume[];
  ruleSet?: RuleSet;
}

/** 一次檢查全部軟淨空（含通過項，UI 可顯示實測距離） */
export function checkSoftClearance(probe: CollisionShape, input: SoftClearanceInput): ClearanceCheck[] {
  const out: ClearanceCheck[] = [];
  for (const pipe of input.obstacles ?? []) {
    const c = checkKeepout(probe, pipe, input.ruleSet);
    if (c) out.push(c);
  }
  for (const v of input.volumes ?? []) out.push(checkClearanceVolume(probe, v));
  return out;
}

