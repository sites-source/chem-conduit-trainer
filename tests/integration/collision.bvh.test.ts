/**
 * L3 Headless 碰撞整合測試（計畫書 §8.2）：真實 mm 場景＋three-mesh-bvh。
 */
import { describe, expect, it } from 'vitest';
import { traceRun } from '../../src/core/bending';
import {
  aabbToWorld,
  boxSolid,
  buildShapeGeometry,
  buildTubeGeometry,
  checkClearanceVolume,
  checkKeepout,
  checkSoftClearance,
  checkSolidKeepout,
  clearanceToWorld,
  CollisionWorld,
  type CollisionSolid,
  equipmentSolidToWorld,
  keepoutRequiredMm,
  obstacleSolid,
  pieceDistance,
  runSolid,
  sdf,
  shapeAabb,
  shapeDistance,
} from '../../src/core/collision';
import { getConduit, getShoeForSize } from '../../src/data/catalog';
import { RULE_SETS } from '../../src/data/rules';
import { SCENES } from '../../src/data/scenes';
import type { ClearanceVolume, ConduitRun, ObstaclePipe } from '../../src/types';

const G22 = getConduit('G22');
const SHOE = getShoeForSize('G22');
const R = SHOE.centerRadiusMm;
const r = G22.odMm / 2;
const RISER_OD = 76;
const RISER: CollisionSolid = {
  id: 'chem-riser',
  label: '酸鹼立管 Ø76',
  shape: { kind: 'cylinder', a: { x: 2000, y: 0, z: 500 }, b: { x: 2000, y: 3550, z: 500 }, radiusMm: RISER_OD / 2 },
};
const bend = (angleDeg: number, toward: { x: number; y: number; z: number }) =>
  ({ kind: 'bend', angleDeg, radiusMm: R, shoeId: SHOE.id, towardDir: toward }) as const;

/** 水平管（+X）在 XY 面向上彎 → 撞立管 */
const runXY: ConduitRun = {
  type: 'run',
  uid: 'run-xy',
  size: 'G22',
  startMm: { x: 1000, y: 1000, z: 500 },
  startDir: { x: 1, y: 0, z: 0 },
  segments: [{ kind: 'straight', lengthMm: 900 }, bend(90, { x: 0, y: 1, z: 0 }), { kind: 'straight', lengthMm: 1000 }],
};

/** 改在 XZ 面以 45° offset 向 +Z 繞行，通過立管時外表面距 = gap */
function runXZ(gap: number): ConduitRun {
  const offset = RISER_OD / 2 + r + gap;
  const s = (offset - 2 * R * (1 - Math.SQRT1_2)) / Math.SQRT1_2;
  return {
    type: 'run',
    uid: `run-xz-${gap}`,
    size: 'G22',
    startMm: { x: 1000, y: 1000, z: 500 },
    startDir: { x: 1, y: 0, z: 0 },
    segments: [
      { kind: 'straight', lengthMm: 300 },
      bend(45, { x: 0, y: 0, z: 1 }),
      { kind: 'straight', lengthMm: s },
      bend(45, { x: 0, y: 0, z: -1 }),
      { kind: 'straight', lengthMm: 2000 },
    ],
  };
}

const required = RULE_SETS.TW_CNS.chemicalClearanceMm;

describe('§8.2-1 XY 向上彎撞 Ø76 立管 → 實體貫穿 Fail', () => {
  it('BVH 判定相交，回報穿透深度與接觸點', () => {
    const world = new CollisionWorld();
    world.add(RISER);
    const hits = world.checkHard(runSolid(runXY));
    expect(hits).toHaveLength(1);
    const h = hits[0]!;
    expect(h.solidId).toBe('chem-riser');
    expect(h.label).toBe('酸鹼立管 Ø76');
    expect(h.bvhIntersects).toBe(true);
    expect(h.penetrationMm).toBeGreaterThan(10);
    expect(h.contactMm.x).toBeGreaterThan(1900);
    expect(h.contactMm.x).toBeLessThan(2040);
    expect(Number.isFinite(h.contactMm.y)).toBe(true);
  });
});

describe('§8.2-2 XZ 繞行：表面距 140 Fail／160 Pass', () => {
  it.each([
    [140, false],
    [160, true],
  ] as const)('gap %i → ok=%s', (gap, ok) => {
    const run = runXZ(gap);
    const world = new CollisionWorld();
    world.add(RISER);
    expect(world.checkHard(runSolid(run))).toEqual([]);
    const c = checkSolidKeepout(runSolid(run).shape, RISER, required);
    expect(c.distanceMm).toBeCloseTo(gap, 3);
    expect(c.ok).toBe(ok);
    expect(c.label).toBe('酸鹼立管 Ø76');
    // BVH 網格距離（多邊形近似）與解析值交叉核對 ≤ 2mm
    const mesh = world.meshSurfaceDistance(runSolid(run).shape, 'chem-riser')!;
    expect(Math.abs(mesh - gap)).toBeLessThan(2);
  });
});

describe('§8.2-3 侵入 VMB 650 門寬 90° 掃掠扇區 → Fail', () => {
  const door: ClearanceVolume = {
    kind: 'door-swing',
    id: 'door',
    label: { zhTW: 'VMB 前門', ja: '扉', en: 'Door' },
    hingeMm: { x: 3363, y: 130, z: 401 },
    radiusMm: 650,
    heightMm: 930,
    closedDir: { x: 1, y: 0, z: 0 },
    sweepDeg: -90,
  };
  const along = (z: number, y = 500): ConduitRun => ({
    type: 'run',
    uid: `door-${z}`,
    size: 'G22',
    startMm: { x: 3000, y, z },
    startDir: { x: 1, y: 0, z: 0 },
    segments: [{ kind: 'straight', lengthMm: 1200 }],
  });
  it('扇區內 → fail（回報侵入深度）', () => {
    const c = checkClearanceVolume(runSolid(along(401 + 300)).shape, door);
    expect(c.ok).toBe(false);
    expect(c.kind).toBe('door-swing');
    expect(c.distanceMm).toBeLessThan(-100);
  });
  it('扇區外（門端 +50）、扇區上方、背側 → pass', () => {
    expect(checkClearanceVolume(runSolid(along(401 + 650 + 50)).shape, door).ok).toBe(true);
    expect(checkClearanceVolume(runSolid(along(401 + 300, 130 + 930 + 100)).shape, door).ok).toBe(true);
    // 掃掠反向（+90＝朝 −Z）：同一條管不在扇區
    const c = checkClearanceVolume(runSolid(along(401 + 300)).shape, { ...door, sweepDeg: 90 });
    expect(c.ok).toBe(true);
    expect(c.distanceMm).toBeCloseTo(300 - r, 3);
  });
  it('box 淨空（CDS 換桶通道）', () => {
    const cart: ClearanceVolume = { kind: 'box', id: 'cart', label: { zhTW: '換桶通道', ja: '', en: '' }, aabb: { min: { x: 1100, y: 0, z: 964 }, max: { x: 2948, y: 2000, z: 1864 } } };
    const run: ConduitRun = { ...along(1200, 1500), uid: 'cart-run', startMm: { x: 1000, y: 1500, z: 1200 } };
    const c = checkClearanceVolume(runSolid(run).shape, cart);
    expect(c.kind).toBe('box');
    expect(c.ok).toBe(false);
  });
});

describe('場景化學管 keepout（規則檔 150mm）', () => {
  const acid = SCENES['NX-4200'].obstacles.find((o) => o.id === 'chem-acid')!;
  const under = (gap: number): ConduitRun => ({
    type: 'run',
    uid: 'u',
    size: 'G22',
    startMm: { x: 1000, y: acid.centerYMm - acid.odMm / 2 - gap - r, z: acid.centerZMm },
    startDir: { x: 1, y: 0, z: 0 },
    segments: [{ kind: 'straight', lengthMm: 500 }],
  });
  it('140 fail／160 pass；ruleKey 指向規則檔', () => {
    for (const rs of [RULE_SETS.TW_CNS, RULE_SETS.JP_JIS]) {
      expect(checkKeepout(runSolid(under(140)).shape, acid, rs)!.ok).toBe(false);
      expect(checkKeepout(runSolid(under(160)).shape, acid, rs)!.ok).toBe(true);
    }
    expect(keepoutRequiredMm(acid)).toBe(acid.keepout!.marginMm);
    const custom: ObstaclePipe = { ...acid, keepout: { marginMm: 300, ruleKey: 'other' } };
    expect(keepoutRequiredMm(custom, RULE_SETS.TW_CNS)).toBe(300);
    const noKeep: ObstaclePipe = { ...acid, keepout: undefined } as ObstaclePipe;
    delete (noKeep as { keepout?: unknown }).keepout;
    expect(checkKeepout(runSolid(under(10)).shape, noKeep)).toBeNull();
    const all = checkSoftClearance(runSolid(under(140)).shape, {
      obstacles: [acid, noKeep],
      volumes: [{ kind: 'box', id: 'b', label: { zhTW: 'b', ja: '', en: '' }, aabb: { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } } }],
      ruleSet: RULE_SETS.JP_JIS,
    });
    expect(all.map((c) => c.ok)).toEqual([false, true]);
    expect(checkSoftClearance(runSolid(under(140)).shape, {})).toEqual([]);
  });
});

describe('CollisionWorld 管理與邊界情形', () => {
  it('完全包含（無三角形相交）仍以 SDF 判定穿透', () => {
    const world = new CollisionWorld({ radialSegments: 12 });
    world.add(boxSolid('cab', { min: { x: 0, y: 0, z: 0 }, max: { x: 1000, y: 1000, z: 1000 } }, 'cabinet', 'CDS-01'));
    const probe = { kind: 'tube' as const, points: [{ x: 400, y: 500, z: 500 }, { x: 600, y: 500, z: 500 }], radiusMm: 10 };
    const hits = world.checkHard(probe);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.ownerUid).toBe('CDS-01');
    expect(hits[0]!.penetrationMm).toBeCloseTo(510, 3);
    expect(world.checkHard(probe, { ignore: ['CDS-01'] })).toEqual([]);
    expect(world.checkHard(probe, { ignore: ['cab'] })).toEqual([]);
  });

  it('相貼不算穿透；add/remove/clear/size；自身忽略', () => {
    const world = new CollisionWorld();
    const scene = SCENES['NX-4200'];
    world.addAll(scene.obstacles.map(obstacleSolid));
    expect(world.size).toBe(scene.obstacles.length);
    const self = runSolid(runXY);
    world.add(self);
    expect(world.checkHard(self)).toEqual([]);
    const acid = scene.obstacles[0]!;
    const touching = { kind: 'capsule' as const, a: { x: 100, y: acid.centerYMm - acid.odMm / 2 - 10, z: acid.centerZMm }, b: { x: 600, y: acid.centerYMm - acid.odMm / 2 - 10, z: acid.centerZMm }, radiusMm: 10 };
    expect(world.checkHard(touching)).toEqual([]);
    expect(world.checkHard({ ...touching, radiusMm: 15 })[0]!.penetrationMm).toBeCloseTo(5, 3);
    expect(world.remove(acid.id)).toBe(true);
    expect(world.remove(acid.id)).toBe(false);
    expect(world.meshSurfaceDistance(touching, 'nope')).toBeNull();
    world.clear();
    expect(world.size).toBe(0);
  });

  it('幾何建構：無 NaN、扇區不建 BVH、少於 2 點拋錯', () => {
    const g = buildTubeGeometry(traceRun(runXY).points, r, 16);
    const arr = g.getAttribute('position').array as Float32Array;
    expect(arr.length).toBeGreaterThan(0);
    expect(Array.from(arr).some(Number.isNaN)).toBe(false);
    const vertical = buildTubeGeometry([{ x: 0, y: 0, z: 0 }, { x: 0, y: 100, z: 0 }], 5);
    expect(vertical.getAttribute('position').count).toBe(2 * 16 + 2);
    expect(buildShapeGeometry({ kind: 'capsule', a: { x: 0, y: 0, z: 0 }, b: { x: 10, y: 0, z: 0 }, radiusMm: 2 }).getIndex()!.count).toBeGreaterThan(0);
    expect(() => buildTubeGeometry([{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }], 5)).toThrow(RangeError);
    expect(() =>
      buildShapeGeometry({ kind: 'sector', hingeMm: { x: 0, y: 0, z: 0 }, radiusMm: 1, heightMm: 1, closedDir: { x: 1, y: 0, z: 0 }, sweepDeg: 90 }),
    ).toThrow();
  });
});

describe('解析距離（shapes）', () => {
  const box = { kind: 'box' as const, aabb: { min: { x: 0, y: 0, z: 0 }, max: { x: 100, y: 100, z: 100 } } };
  const cyl = { kind: 'cylinder' as const, a: { x: 300, y: 0, z: 50 }, b: { x: 300, y: 100, z: 50 }, radiusMm: 20 };
  const sector = { kind: 'sector' as const, hingeMm: { x: 0, y: 0, z: 0 }, radiusMm: 100, heightMm: 100, closedDir: { x: 1, y: 0, z: 0 }, sweepDeg: -90 };
  it('box／cylinder／sector SDF', () => {
    expect(sdf(box, { x: 50, y: 50, z: 50 })).toBe(-50);
    expect(sdf(box, { x: 103, y: 104, z: 50 })).toBe(5);
    expect(sdf(cyl, { x: 300, y: 150, z: 50 })).toBe(50);
    expect(sdf(cyl, { x: 330, y: 50, z: 50 })).toBeCloseTo(10, 9);
    expect(sdf(sector, { x: 30, y: 50, z: 30 })).toBeCloseTo(-30, 9);
    expect(sdf(sector, { x: 150, y: 50, z: 50 })).toBeCloseTo(Math.hypot(150, 50) - 100, 9);
    expect(sdf(sector, { x: 50, y: 50, z: -20 })).toBeCloseTo(20, 9);
    expect(sdf(sector, { x: 30, y: 130, z: 30 })).toBeCloseTo(30, 9);
  });
  it('box probe 對 box／cylinder／sector；不支援的 probe 拋錯', () => {
    const b2 = { kind: 'box' as const, aabb: { min: { x: 150, y: 0, z: 0 }, max: { x: 200, y: 100, z: 100 } } };
    expect(pieceDistance(box, b2).distanceMm).toBe(50);
    expect(pieceDistance(box, { kind: 'box', aabb: { min: { x: 90, y: 10, z: 10 }, max: { x: 200, y: 90, z: 90 } } }).distanceMm).toBe(-10);
    expect(pieceDistance(box, cyl).distanceMm).toBeCloseTo(180, 6);
    expect(pieceDistance(box, { ...sector, hingeMm: { x: 0, y: 0, z: 150 } }).distanceMm).toBeCloseTo(50, 6);
    expect(pieceDistance(box, { ...sector, hingeMm: { x: 0, y: 0, z: 150 }, sweepDeg: 90 }).distanceMm).toBeLessThan(0);
    expect(shapeDistance(box, { kind: 'tube', points: [{ x: 120, y: 0, z: 0 }, { x: 120, y: 100, z: 0 }], radiusMm: 10 }).distanceMm).toBeCloseTo(10, 6);
    expect(() => pieceDistance(sector, box)).toThrow();
    expect(() => shapeDistance({ kind: 'tube', points: [{ x: 0, y: 0, z: 0 }], radiusMm: 1 }, box)).toThrow();
  });
  it('AABB 與座標轉換', () => {
    expect(shapeAabb(sector).max.y).toBe(100);
    expect(shapeAabb(sector).min.x).toBe(-100);
    expect(shapeAabb(cyl).min.x).toBe(280);
    expect(shapeAabb(box)).toBe(box.aabb);
    const placement = { instanceId: 'VMB-01', equipmentId: 'x', originMm: { x: 3300, y: 0, z: 0 }, rotationYDeg: 90 as const };
    const w = aabbToWorld({ min: { x: 0, y: 0, z: 0 }, max: { x: 846, y: 2400, z: 141 } }, placement);
    expect(w).toEqual({ min: { x: 3300, y: 0, z: -846 }, max: { x: 3441, y: 2400, z: 0 } });
    const s = equipmentSolidToWorld({ id: 'frame', label: { zhTW: '框架', ja: '', en: '' }, aabb: { min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 10, z: 10 } } }, { ...placement, rotationYDeg: 0 });
    expect(s.id).toBe('VMB-01/frame');
    expect(s.ownerUid).toBe('VMB-01');
    const door: ClearanceVolume = { kind: 'door-swing', id: 'd', label: { zhTW: 'd', ja: '', en: '' }, hingeMm: { x: 10, y: 0, z: 0 }, radiusMm: 650, heightMm: 900, closedDir: { x: 1, y: 0, z: 0 }, sweepDeg: -90 };
    const dw = clearanceToWorld(door, placement);
    expect(dw.id).toBe('VMB-01/d');
    expect(dw.kind === 'door-swing' && dw.hingeMm.z).toBeCloseTo(-10, 9);
    const bw = clearanceToWorld({ kind: 'box', id: 'b', label: door.label, aabb: { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } } }, placement);
    expect(bw.kind === 'box' && bw.aabb.min.z).toBe(-1);
  });
});
