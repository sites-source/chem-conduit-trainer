import { describe, expect, it } from 'vitest';
import {
  ARC_SEGMENTS_MAX,
  ARC_SEGMENTS_MIN,
  closestTOnSegment,
  computeBend90,
  computeEmtFactoryOffset,
  computeOffset,
  computeSaddle,
  cumulativeBendDeg,
  factoryBendGeometry,
  getEmtFactoryBend,
  norm,
  pointAtArcLength,
  polylineLength,
  projectOntoPolyline,
  saddleProfile,
  sameDirection,
  sampleRunPath,
  segmentSegmentClosest,
  traceRun,
  validatePushAngle,
} from '../../src/core/bending';
import { BENDER_SHOES, getConduit, getPart } from '../../src/data/catalog';
import { EMT_SIZES, RSG_SIZES, type ConduitRun, type RunSegment } from '../../src/types';

const close = (a: number, b: number, tol = 0.1) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe('computeBend90', () => {
  it.each(RSG_SIZES.map((s) => [s] as const))('%s：R＝CACTUS BS-G 鞋模中心半徑', (size) => {
    const shoe = BENDER_SHOES.find((s) => s.size === size)!;
    const r = computeBend90(size);
    expect(r.radiusMm).toBe(shoe.centerRadiusMm);
    close(r.arcLengthMm, (Math.PI / 2) * shoe.centerRadiusMm, 1e-9);
    close(r.gainMm, 2 * shoe.centerRadiusMm - (Math.PI / 2) * shoe.centerRadiusMm, 1e-9);
    close(r.innerRadiusMm, shoe.centerRadiusMm - getConduit(size).odMm / 2, 1e-9);
    expect(r.calculated).toBe(true);
  });

  it('BS-G16 R100 ～ BS-G54 R240；G22 數值', () => {
    expect(computeBend90('G16').radiusMm).toBe(100);
    expect(computeBend90('G54').radiusMm).toBe(240);
    const g22 = computeBend90('G22');
    close(g22.arcLengthMm, 188.4956);
    close(g22.gainMm, 51.5044);
    close(g22.innerRadiusMm, 106.75);
  });

  it.each(EMT_SIZES.map((s) => [s] as const))('%s：EMT 用 DS03 成品彎頭 R', (size) => {
    const part = getEmtFactoryBend(size);
    expect(part.kind).toBe('emt-normal-bend');
    expect(computeBend90(size).radiusMm).toBe(part.dims.centerRadiusMm);
  });
});

describe('computeOffset', () => {
  it('30° Travel＝2.0×O、45° Travel＝1.414×O', () => {
    close(computeOffset({ offsetMm: 200, angleDeg: 30 }).travelMm, 400);
    close(computeOffset({ offsetMm: 200, angleDeg: 45 }).travelMm, 282.84);
    close(computeOffset({ offsetMm: 100, angleDeg: 45 }).travelMm / 100, 1.414, 0.001);
  });
  it('縮短量 O·tan(θ/2)、累計 2θ', () => {
    const r = computeOffset({ offsetMm: 200, angleDeg: 30 });
    close(r.shrinkMm, 200 * Math.tan(Math.PI / 12));
    close(r.shrinkMm, 53.59);
    expect(r.cumulativeDeg).toBe(60);
    close(computeOffset({ offsetMm: 100, angleDeg: 45 }).shrinkMm, 41.42);
  });
  it('非法輸入拋錯', () => {
    expect(() => computeOffset({ offsetMm: 0, angleDeg: 30 })).toThrow(RangeError);
    expect(() => computeOffset({ offsetMm: 100, angleDeg: 0 })).toThrow(RangeError);
    expect(() => computeOffset({ offsetMm: 100, angleDeg: 91 })).toThrow(RangeError);
    expect(() => computeOffset({ offsetMm: Number.NaN, angleDeg: 30 })).toThrow(RangeError);
  });
});

describe('computeSaddle', () => {
  it('3 點：彎點、角度與 2D 座標誤差 < 0.1mm', () => {
    const r = computeSaddle({ points: 3, obstacleOdMm: 90, clearanceMm: 10, angleDeg: 45 });
    expect(r.riseMm).toBe(100);
    const d = 100 / Math.sin(Math.PI / 8);
    expect(r.markPositionsMm).toHaveLength(3);
    close(r.markPositionsMm[1]!, d);
    close(r.markPositionsMm[1]!, 261.31);
    close(r.markPositionsMm[2]!, 2 * d);
    expect(r.bendAnglesDeg).toEqual([22.5, -45, 22.5]);
    expect(r.cumulativeDeg).toBe(90);
    close(r.shrinkMm, 2 * 100 * Math.tan(Math.PI / 16));
    const prof = saddleProfile(r);
    expect(prof).toHaveLength(3);
    close(prof[1]!.v, 100);
    close(prof[2]!.v, 0);
    // 縮短量＝管長 − 水平投影
    close(r.markPositionsMm[2]! - prof[2]!.u, r.shrinkMm);
  });

  it('4 點：兩組 offset＋頂部直段，終點回到原高度', () => {
    const r = computeSaddle({ points: 4, obstacleOdMm: 60, clearanceMm: 20, angleDeg: 30 });
    expect(r.riseMm).toBe(80);
    expect(r.markPositionsMm).toHaveLength(4);
    close(r.markPositionsMm[1]!, 160);
    close(r.markPositionsMm[2]! - r.markPositionsMm[1]!, 100);
    close(r.markPositionsMm[3]!, 420);
    expect(r.bendAnglesDeg).toEqual([30, -30, -30, 30]);
    expect(r.cumulativeDeg).toBe(120);
    const prof = saddleProfile(r);
    close(prof[1]!.v, 80);
    close(prof[2]!.v, 80);
    close(prof[3]!.v, 0);
    close(r.markPositionsMm[3]! - prof[3]!.u, r.shrinkMm);
    close(r.shrinkMm, 2 * 80 * Math.tan(Math.PI / 12));
  });

  it('非法輸入拋錯', () => {
    expect(() => computeSaddle({ points: 3, obstacleOdMm: 0, clearanceMm: 0, angleDeg: 45 })).toThrow(RangeError);
    expect(() => computeSaddle({ points: 3, obstacleOdMm: 50, clearanceMm: -1, angleDeg: 45 })).toThrow(RangeError);
    expect(() => computeSaddle({ points: 3, obstacleOdMm: 50, clearanceMm: 0, angleDeg: 120 })).toThrow(RangeError);
    expect(() => computeSaddle({ points: 5 as 3, obstacleOdMm: 50, clearanceMm: 0, angleDeg: 45 })).toThrow(RangeError);
  });
});

describe('computeEmtFactoryOffset', () => {
  it('E25 最小偏移＝2×(R＋L2)＝340', () => {
    const r = computeEmtFactoryOffset('E25');
    expect(r.minOffsetMm).toBe(340);
    expect(r.cumulativeDeg).toBe(180);
  });
  it.each(EMT_SIZES.map((s) => [s] as const))('%s 依 DS03 dims', (size) => {
    const p = getEmtFactoryBend(size);
    expect(computeEmtFactoryOffset(size).minOffsetMm).toBe(2 * (p.dims.centerRadiusMm! + p.dims.legLengthMm!));
  });
  it('RSG 拋錯', () => expect(() => computeEmtFactoryOffset('G22')).toThrow());
});

describe('factoryBendGeometry / getEmtFactoryBend', () => {
  it('DF13 也可解析；非彎頭零件拋錯', () => {
    expect(factoryBendGeometry('pana-DF1322').radiusMm).toBe(110);
    expect(() => factoryBendGeometry('pana-DS0125')).toThrow();
    expect(() => getEmtFactoryBend('G22')).toThrow();
  });
});

describe('cumulativeBendDeg', () => {
  it('現場彎取絕對值、成品彎頭 90°', () => {
    const segs: RunSegment[] = [
      { kind: 'straight', lengthMm: 100 },
      { kind: 'bend', angleDeg: -45, radiusMm: 120, shoeId: 'cactus-BS-G22', towardDir: { x: 0, y: 1, z: 0 } },
      { kind: 'factory-bend', partId: 'pana-DS0325', towardDir: { x: 0, y: 1, z: 0 } },
    ];
    expect(cumulativeBendDeg(segs)).toBe(135);
    expect(cumulativeBendDeg([])).toBe(0);
  });
});

describe('validatePushAngle', () => {
  it('BS-G 單次 ≤ 90° pass、> 90° warn（分段推壓）', () => {
    expect(validatePushAngle('G22', 90)).toMatchObject({ severity: 'pass', pushes: 1, maxAnglePerPushDeg: 90 });
    expect(validatePushAngle('G54', 120)).toMatchObject({ severity: 'warn', pushes: 2 });
  });
  it('EMT 不現場彎管 → fail；非法角度拋錯', () => {
    expect(validatePushAngle('E51', 30).severity).toBe('fail');
    expect(() => validatePushAngle('G22', 0)).toThrow(RangeError);
  });
});

const run = (segments: RunSegment[], size: ConduitRun['size'] = 'G22'): ConduitRun => ({
  type: 'run',
  uid: 'r1',
  size,
  startMm: { x: 0, y: 1000, z: 0 },
  startDir: { x: 1, y: 0, z: 0 },
  segments,
});

describe('sampleRunPath / traceRun', () => {
  it('90° 彎：終點、方向、弧上點皆在半徑上；每弧 8 段', () => {
    const r = run([
      { kind: 'straight', lengthMm: 500 },
      { kind: 'bend', angleDeg: 90, radiusMm: 120, shoeId: 'cactus-BS-G22', towardDir: { x: 0, y: 1, z: 0 } },
      { kind: 'straight', lengthMm: 300 },
    ]);
    const t = traceRun(r);
    expect(t.points).toHaveLength(1 + 1 + ARC_SEGMENTS_MAX + 1);
    close(t.endMm.x, 620, 1e-6);
    close(t.endMm.y, 1000 + 120 + 300, 1e-6);
    close(t.endDir.y, 1, 1e-9);
    close(t.lengthMm, 500 + 60 * Math.PI + 300, 1e-6);
    expect(t.bends[0]!.centreMm).toEqual({ x: 500, y: 1120, z: 0 });
    for (const p of t.points.slice(1, 1 + ARC_SEGMENTS_MAX + 1)) {
      close(Math.hypot(p.x - 500, p.y - 1120), 120, 1e-6);
    }
    for (const p of t.points) expect(Number.isNaN(p.x + p.y + p.z)).toBe(false);
    expect(sampleRunPath(r, { arcSegments: 3 })).toHaveLength(1 + 1 + ARC_SEGMENTS_MIN + 1);
    expect(sampleRunPath(r, { arcSegments: 7 })).toHaveLength(1 + 1 + 7 + 1);
  });

  it('towardDir 非正交時取其垂直分量', () => {
    const t = traceRun(run([{ kind: 'bend', angleDeg: 90, radiusMm: 120, shoeId: 'cactus-BS-G22', towardDir: { x: 1, y: 0, z: 1 } }]));
    close(t.endDir.z, 1, 1e-9);
    close(t.endMm.x, 120, 1e-6);
    close(t.endMm.z, 120, 1e-6);
  });

  it('Offset：兩 45° 彎回到原方向，偏移量正確', () => {
    const R = 120;
    const t = traceRun(
      run([
        { kind: 'bend', angleDeg: 45, radiusMm: R, shoeId: 'cactus-BS-G22', towardDir: { x: 0, y: 0, z: 1 } },
        { kind: 'straight', lengthMm: 200 },
        { kind: 'bend', angleDeg: 45, radiusMm: R, shoeId: 'cactus-BS-G22', towardDir: { x: 0, y: 0, z: -1 } },
      ]),
    );
    close(t.endDir.x, 1, 1e-9);
    close(t.endMm.z, 2 * R * (1 - Math.SQRT1_2) + 200 * Math.SQRT1_2, 1e-6);
  });

  it('成品彎頭：L2＋R 弧＋L2；兩個 DS03 偏移＝2(R+L2)', () => {
    const t = traceRun(
      run(
        [
          { kind: 'factory-bend', partId: 'pana-DS0325', towardDir: { x: 0, y: 1, z: 0 } },
          { kind: 'factory-bend', partId: 'pana-DS0325', towardDir: { x: 1, y: 0, z: 0 } },
        ],
        'E25',
      ),
    );
    const p = getPart('pana-DS0325');
    close(t.endMm.y - 1000, p.dims.centerRadiusMm! + p.dims.legLengthMm! * 2 + p.dims.centerRadiusMm!, 1e-6);
    close(t.endMm.x, computeEmtFactoryOffset('E25').minOffsetMm, 1e-6);
    close(t.endDir.x, 1, 1e-9);
  });

  it('非法段落拋錯', () => {
    expect(() => traceRun(run([{ kind: 'straight', lengthMm: -1 }]))).toThrow(RangeError);
    expect(() => traceRun(run([{ kind: 'bend', angleDeg: 0, radiusMm: 120, shoeId: 'x', towardDir: { x: 0, y: 1, z: 0 } }]))).toThrow(RangeError);
    expect(() => traceRun(run([{ kind: 'bend', angleDeg: 45, radiusMm: 0, shoeId: 'x', towardDir: { x: 0, y: 1, z: 0 } }]))).toThrow(RangeError);
    expect(() => traceRun(run([{ kind: 'bend', angleDeg: 45, radiusMm: 120, shoeId: 'x', towardDir: { x: 1, y: 0, z: 0 } }]))).toThrow(/parallel/);
    expect(() => traceRun({ ...run([]), startDir: { x: 0, y: 0, z: 0 } })).toThrow(RangeError);
  });
});

describe('vec helpers', () => {
  it('投影／弧長／線段距離', () => {
    const pts = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 100, y: 0, z: 0 },
      { x: 100, y: 100, z: 0 },
    ];
    expect(polylineLength(pts)).toBe(200);
    const pr = projectOntoPolyline({ x: 120, y: 50, z: 0 }, pts);
    expect(pr.s).toBe(150);
    expect(pr.distance).toBe(20);
    expect(pointAtArcLength(pts, 150)).toEqual({ x: 100, y: 50, z: 0 });
    expect(pointAtArcLength(pts, 999)).toEqual({ x: 100, y: 100, z: 0 });
    expect(() => projectOntoPolyline({ x: 0, y: 0, z: 0 }, [pts[0]!])).toThrow();
    expect(() => projectOntoPolyline({ x: 0, y: 0, z: 0 }, [pts[0]!, pts[1]!])).toThrow();
    expect(closestTOnSegment({ x: 1, y: 1, z: 1 }, pts[0]!, pts[1]!)).toBe(0);
    const o = { x: 0, y: 0, z: 0 };
    const X = { x: 10, y: 0, z: 0 };
    expect(segmentSegmentClosest(o, o, o, o).distance).toBe(0);
    expect(segmentSegmentClosest(o, o, { x: 0, y: 5, z: 0 }, { x: 10, y: 5, z: 0 }).distance).toBe(5);
    expect(segmentSegmentClosest(o, X, { x: 3, y: 4, z: 0 }, { x: 3, y: 4, z: 0 }).distance).toBe(4);
    expect(segmentSegmentClosest(o, X, { x: 0, y: 2, z: 0 }, { x: 10, y: 2, z: 0 }).distance).toBe(2);
    expect(segmentSegmentClosest(o, X, { x: 20, y: -5, z: 3 }, { x: 20, y: 5, z: 3 }).distance).toBeCloseTo(Math.hypot(10, 3));
    expect(segmentSegmentClosest(o, X, { x: 5, y: 1, z: 3 }, { x: 5, y: 10, z: 3 }).distance).toBeCloseTo(Math.hypot(1, 3));
    expect(segmentSegmentClosest(o, X, { x: 5, y: -10, z: 3 }, { x: 5, y: -1, z: 3 }).distance).toBeCloseTo(Math.hypot(1, 3));
    expect(sameDirection({ x: 0, y: 2, z: 0 }, { x: 0, y: 1, z: 0 })).toBe(true);
    expect(sameDirection({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(false);
    expect(() => norm({ x: 0, y: 0, z: 0 })).toThrow(RangeError);
  });
});
