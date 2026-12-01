import { describe, expect, it } from 'vitest';
import {
  alignPortToPort,
  applyTransform,
  autoRackClamp,
  eulerAligningZ,
  eulerXYZToMat3,
  isOnWorkplane,
  lockAxis,
  mat3Apply,
  mat3ToEulerXYZ,
  pointBoxDistance,
  portFrameError,
  portToWorld,
  portsCompatible,
  projectDirToWorkplane,
  projectToWorkplane,
  RACK_SNAP_ZONE_MM,
  rotateY,
  transformPortFrame,
  workplaneNormal,
} from '../../src/core/snapping';
import { getConduit, getPart } from '../../src/data/catalog';
import { SCENES } from '../../src/data/scenes';
import type { ConduitRun, PortFrame, Vec3Mm } from '../../src/types';

const port = (id: string, p: Vec3Mm, n: Vec3Mm, u: Vec3Mm, extra: Partial<PortFrame> = {}): PortFrame => ({
  id,
  positionMm: p,
  normal: n,
  up: u,
  ...extra,
});

describe('alignPortToPort', () => {
  const cases: [string, PortFrame, PortFrame][] = [
    ['同軸反向', port('a', { x: 10, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), port('b', { x: 500, y: 1200, z: 300 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })],
    ['任意方向', port('a', { x: 3, y: -7, z: 11 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }), port('b', { x: 4078, y: 1900, z: 266 }, { x: 0.3, y: 0.8, z: -0.52 }, { x: 0, y: 0, z: 1 })],
    ['朝上端口', port('a', { x: 0, y: -50, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }), port('b', { x: 550, y: 1600, z: 250 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 })],
  ];
  it.each(cases)('%s：位置誤差 < 0.01mm、A.normal = −B.normal、up 對齊', (_n, a, b) => {
    const t = alignPortToPort(a, b);
    expect(t.errorMm).toBeLessThan(0.01);
    const moved = transformPortFrame(t, a);
    const e = portFrameError(moved, b);
    expect(e.positionErrorMm).toBeLessThan(0.01);
    expect(e.normalError).toBeLessThan(1e-9);
    expect(e.upError).toBeLessThan(1e-9);
    // Euler 與矩陣一致（PlacedPart.rotationDeg 可直接重建）
    const m = eulerXYZToMat3(t.rotationDeg);
    const v = { x: 0.2, y: -0.5, z: 0.7 };
    const r1 = mat3Apply(m, v);
    const r2 = mat3Apply(t.rotation, v);
    expect(Math.hypot(r1.x - r2.x, r1.y - r2.y, r1.z - r2.z)).toBeLessThan(1e-9);
    // column-major 4x4 與 rotation/translation 一致
    expect(t.matrix[12]).toBe(t.translationMm.x);
    expect(t.matrix[1]).toBe(t.rotation[3]);
    expect(t.positionMm).toEqual(t.translationMm);
    expect(applyTransform(t, a.positionMm).x).toBeCloseTo(b.positionMm.x, 6);
  });

  it('萬向鎖分支：Euler 往返', () => {
    const e = mat3ToEulerXYZ(eulerXYZToMat3({ x: 30, y: 90, z: 0 }));
    expect(e.y).toBeCloseTo(90, 6);
    const m1 = eulerXYZToMat3({ x: 30, y: 90, z: 0 });
    const m2 = eulerXYZToMat3(e);
    m1.forEach((v, i) => expect(v).toBeCloseTo(m2[i]!, 6));
  });
});

describe('port helpers', () => {
  it('portsCompatible：管徑／系統', () => {
    const base = port('a', { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    expect(portsCompatible(base, base)).toBe(true);
    expect(portsCompatible({ ...base, nominalSize: 'E25', system: 'EMT' }, { ...base, nominalSize: 'E25', system: 'ANY' })).toBe(true);
    expect(portsCompatible({ ...base, nominalSize: 'E25' }, { ...base, nominalSize: 'G22' })).toBe(false);
    expect(portsCompatible({ ...base, system: 'EMT' }, { ...base, system: 'RSG' })).toBe(false);
  });

  it('portToWorld：原點＋繞 Y 旋轉', () => {
    const p = port('upper', { x: 100, y: 1900, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    const w = portToWorld(p, { instanceId: 'VMB-01', equipmentId: 'x', originMm: { x: 3300, y: 0, z: 0 }, rotationYDeg: 90 });
    expect(w.id).toBe('VMB-01/upper');
    expect(w.positionMm.x).toBeCloseTo(3300, 9);
    expect(w.positionMm.z).toBeCloseTo(-100, 9);
    expect(w.normal.z).toBeCloseTo(-1, 9);
    expect(rotateY({ x: 0, y: 0, z: 1 }, 90).x).toBeCloseTo(1, 9);
  });
});

describe('axis lock / workplane', () => {
  const o = { x: 100, y: 200, z: 300 };
  const t = { x: 150, y: 260, z: 390 };
  it('X/Y/Z 鎖軸只改變該軸', () => {
    expect(lockAxis(o, t, 'x')).toEqual({ x: 150, y: 200, z: 300 });
    expect(lockAxis(o, t, 'y')).toEqual({ x: 100, y: 260, z: 300 });
    expect(lockAxis(o, t, 'z')).toEqual({ x: 100, y: 200, z: 390 });
    expect(lockAxis(o, t, 'none')).toEqual(t);
  });
  it('XY/XZ/YZ 工作平面投影', () => {
    expect(projectToWorkplane(t, 'XY', o)).toEqual({ x: 150, y: 260, z: 300 });
    expect(projectToWorkplane(t, 'XZ', o)).toEqual({ x: 150, y: 200, z: 390 });
    expect(projectToWorkplane(t, 'YZ', o)).toEqual({ x: 100, y: 260, z: 390 });
    expect(isOnWorkplane(projectToWorkplane(t, 'XZ', o), 'XZ', o)).toBe(true);
    expect(isOnWorkplane(t, 'XZ', o)).toBe(false);
    expect(workplaneNormal('YZ')).toEqual({ x: 1, y: 0, z: 0 });
    const d = projectDirToWorkplane({ x: 1, y: 1, z: 0 }, 'XZ');
    expect(d.x).toBeCloseTo(1, 12);
    expect(d.y).toBe(0);
    expect(() => projectDirToWorkplane({ x: 0, y: 1, z: 0 }, 'XZ')).toThrow();
  });
});

describe('autoRackClamp', () => {
  const rack = SCENES['NX-4200'].cableRack!;
  const rackPart = getPart(rack.partId);
  const railH = rackPart.dims.sideRailHeightMm!;
  const zTo = rack.zFromMm + rackPart.dims.widthMm!;
  const r = getConduit('E25').odMm / 2;

  it('垂直 EMT 由下往上接近外側親桁（< 80mm）→ 上緣 QRPV1＋25C22C', () => {
    const x = 3000;
    const z = rack.zFromMm - 40 - r; // 外表面距親桁外側面 40
    const pts = [
      { x, y: 2400, z },
      { x, y: rack.bottomYMm + railH, z },
    ];
    const top = autoRackClamp({ points: pts, size: 'E25' }, rack, 'top');
    expect(top).toHaveLength(1);
    expect(top[0]!.orientation).toBe('vertical');
    expect(top[0]!.bracket.partId).toBe('negurosu-QRPV1');
    expect(top[0]!.clip.partId).toBe('negurosu-25C22C');
    expect(top[0]!.railZMm).toBe(rack.zFromMm);
    expect(top[0]!.railOutward.z).toBe(-1);
    expect(top[0]!.bracket.rotationDeg.y).toBe(180);
    expect(top[0]!.bracket.positionMm).toEqual({ x, y: rack.bottomYMm + railH, z: rack.zFromMm });
    expect(top[0]!.surfaceGapMm).toBeCloseTo(40, 6);
    // 切換為下緣：K10L（公司實務作法）
    const bottom = autoRackClamp({ points: pts, size: 'E25' }, rack, 'bottom');
    expect(bottom[0]!.bracket.partId).toBe('negurosu-K10L');
    expect(bottom[0]!.bracket.practiceNote).toMatch(/公司實務/);
    expect(bottom[0]!.bracket.positionMm.y).toBe(rack.bottomYMm);
    expect(bottom[0]!.bracket.rotationDeg.x).toBe(180);
    expect(bottom[0]!.clip.partId).toBe('negurosu-25C22C');
  });

  it('水平 EMT 沿操作側親桁 → QRPS1；clip 局部 +Z 對齊管軸', () => {
    const y = rack.bottomYMm + railH + 30;
    const z = zTo + 10 + r;
    const run: ConduitRun = {
      type: 'run',
      uid: 'r',
      size: 'E19',
      startMm: { x: 1000, y, z },
      startDir: { x: 1, y: 0, z: 0 },
      segments: [{ kind: 'straight', lengthMm: 800 }],
    };
    const res = autoRackClamp(run, rack, 'top');
    expect(res).toHaveLength(1);
    expect(res[0]!.bracket.partId).toBe('negurosu-QRPS1');
    expect(res[0]!.clip.partId).toBe('negurosu-19C');
    expect(res[0]!.railOutward.z).toBe(1);
    expect(res[0]!.bracket.rotationDeg.y).toBe(0);
    expect(res[0]!.orientation).toBe('horizontal');
  });

  it('熱區外、非 EMT、退化折線 → 無扣件', () => {
    const far = [
      { x: 3000, y: 2400, z: rack.zFromMm - RACK_SNAP_ZONE_MM - r - 5 },
      { x: 3000, y: 4600, z: rack.zFromMm - RACK_SNAP_ZONE_MM - r - 5 },
    ];
    expect(autoRackClamp({ points: far, size: 'E25' }, rack, 'top')).toEqual([]);
    expect(autoRackClamp({ points: far, size: 'E25' }, rack, 'top', { snapZoneMm: 200, stepMm: 10 })).toHaveLength(1);
    expect(autoRackClamp({ points: far, size: 'G22' }, rack, 'top', { snapZoneMm: 200 })).toEqual([]);
    expect(autoRackClamp({ points: [far[0]!], size: 'E25' }, rack, 'top')).toEqual([]);
    expect(autoRackClamp({ points: [far[0]!, far[0]!], size: 'E25' }, rack, 'top')).toEqual([]);
  });

  it('非線槽零件拋錯', () => {
    expect(() => autoRackClamp({ points: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], size: 'E25' }, { ...rack, partId: 'negurosu-D1' }, 'top')).toThrow();
  });

  it('eulerAligningZ / pointBoxDistance', () => {
    const e = eulerAligningZ({ x: 0, y: 1, z: 0 });
    const z = mat3Apply(eulerXYZToMat3(e), { x: 0, y: 0, z: 1 });
    expect(z.y).toBeCloseTo(1, 9);
    const e2 = eulerAligningZ({ x: 1, y: 0, z: 0 });
    expect(mat3Apply(eulerXYZToMat3(e2), { x: 0, y: 0, z: 1 }).x).toBeCloseTo(1, 9);
    expect(pointBoxDistance({ x: 5, y: 5, z: 5 }, { min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 10, z: 10 } })).toBe(0);
    expect(pointBoxDistance({ x: 13, y: 14, z: 5 }, { min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 10, z: 10 } })).toBe(5);
  });
});
