import { describe, expect, it } from 'vitest';
import { BENDER_SHOES, CONDUITS, PARTS, getConduit, getPart, getShoeForSize } from '../../src/data/catalog';
import { PART_DIM_KEYS } from '../../src/data/catalog/dimKeys';
import { RULE_SETS } from '../../src/data/rules';
import { EMT_SIZES, RSG_SIZES, type SourceRef } from '../../src/types';

/** L1 Schema：全部資料具合法 sourceRef 與正數 mm 尺寸（計畫書 §8.1） */

function expectValidSource(ref: SourceRef, where: string) {
  expect(ref, where).toBeDefined();
  expect(['catalog', 'company-drawing', 'design-assumption', 'calculated', 'regulation'], where).toContain(ref.kind);
  if (ref.kind === 'catalog') {
    expect(ref.url, `${where}: catalog sourceRef 必須有 URL`).toMatch(/^https?:\/\//);
  }
  const text = JSON.stringify(ref);
  expect(text, `${where}: 不得引用未確認值`).not.toMatch(/未確認/);
}

describe('conduits', () => {
  it('EMT E19–E63 與 RSG G16–G54 全 12 階，且不超出上限', () => {
    expect(CONDUITS.map((c) => c.id).sort()).toEqual([...EMT_SIZES, ...RSG_SIZES].sort());
  });

  it.each(CONDUITS.map((c) => [c.id, c] as const))('%s：正數尺寸、ID=OD−2t、定尺 3660', (_id, c) => {
    expectValidSource(c.sourceRef, c.id);
    for (const v of [c.odMm, c.wallMm, c.idMm, c.stockLengthMm, c.massKgPerM, c.odTolMm]) {
      expect(Number.isFinite(v) && v > 0).toBe(true);
    }
    expect(c.idMm).toBeCloseTo(c.odMm - 2 * c.wallMm, 1);
    expect(c.stockLengthMm).toBe(3660);
    expect(c.system).toBe(c.id.startsWith('E') ? 'EMT' : 'RSG');
    expect(Boolean(c.thread)).toBe(c.system === 'RSG');
  });

  it('關鍵實寸對照 REAL_ASSET_SPECS §1', () => {
    expect(getConduit('E25').odMm).toBe(25.4);
    expect(getConduit('E63').odTolMm).toBe(0.25);
    expect(getConduit('G22').odMm).toBe(26.5);
    expect(getConduit('G54').wallMm).toBe(2.8);
  });
});

describe('parts', () => {
  it('ID 全域唯一', () => {
    const ids = PARTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(PARTS.map((p) => [p.id, p] as const))('%s：sourceRef、必要 dims、適用管徑', (id, p) => {
    expectValidSource(p.sourceRef, id);
    const required = PART_DIM_KEYS[p.kind];
    expect(required, `${id}: 未定義 kind ${p.kind} 的 dim keys`).toBeDefined();
    for (const k of required) {
      const v = p.dims[k];
      expect(v, `${id}.dims.${k}`).toBeTypeOf('number');
      expect(Number.isFinite(v) && (v as number) > 0, `${id}.dims.${k}=${v}`).toBe(true);
    }
    for (const v of Object.values(p.dims)) expect(Number.isFinite(v)).toBe(true);
    expect(p.zones.length).toBeGreaterThan(0);
    expect(p.names.zhTW && p.names.ja && p.names.en).toBeTruthy();
    for (const s of p.sizes) expect(() => getConduit(s)).not.toThrow();
    // EMT／RSG 配件不得混接：管徑要與適用管種一致
    for (const s of p.sizes) {
      expect(p.systems, `${id} 尺寸 ${s} 與管種不符`).toContain(s.startsWith('E') ? 'EMT' : 'RSG');
    }
  });

  it('線槽與 EMT 零件只在非防爆區；防爆專用零件只在防爆區', () => {
    for (const p of PARTS) {
      if (p.kind === 'cable-rack' || p.kind === 'rack-conduit-bracket' || p.kind === 'pipe-rack-clip') {
        expect(p.zones, p.id).toEqual(['NX']);
      }
      if (p.systems.length === 1 && p.systems[0] === 'EMT') expect(p.zones, p.id).not.toContain('EX');
      if (p.kind === 'seal-fitting' || p.kind === 'ex-junction-box') expect(p.zones, p.id).toEqual(['EX']);
    }
  });

  it('Gate 1 決議零件齊備', () => {
    for (const id of [
      'pana-DS0325',
      'shimada-STH-1',
      'shimada-SFT-22H',
      'shimada-SFT-36H',
      'negurosu-QRPS1',
      'negurosu-QRPV1',
      'negurosu-K10L',
      'negurosu-25C22C',
      'negurosu-QR30',
    ]) {
      expect(() => getPart(id), id).not.toThrow();
    }
    expect(getPart('negurosu-25C22C').sizes).toEqual(expect.arrayContaining(['E25', 'G22']));
    expect(getPart('negurosu-K10L').practiceNote).toBeTruthy();
    expect(getPart('shimada-STH-1').approximate).toBeTruthy();
    expect(() => getPart('does-not-exist')).toThrow();
  });
});

describe('bender shoes（CACTUS BS-G）', () => {
  it('只有 RSG G16–G54，半徑與官方一致', () => {
    const expected = { G16: 100, G22: 120, G28: 150, G36: 180, G42: 220, G54: 240 } as const;
    expect(BENDER_SHOES.map((s) => s.size).sort()).toEqual([...RSG_SIZES].sort());
    for (const size of RSG_SIZES) {
      const shoe = getShoeForSize(size);
      expectValidSource(shoe.sourceRef, shoe.id);
      expect(shoe.centerRadiusMm).toBe(expected[size]);
      expect(shoe.maxAnglePerPushDeg).toBe(90);
      expect(shoe.innerRadiusMm).toBeLessThan(shoe.centerRadiusMm);
    }
  });
});

describe('rules', () => {
  it('TW_CNS 與 JP_JIS 門檻', () => {
    const tw = RULE_SETS.TW_CNS;
    const jp = RULE_SETS.JP_JIS;
    for (const r of [tw, jp]) {
      expect(r.cumulativeBend).toEqual({ warnAboveDeg: 270, failAboveDeg: 360 });
      expect(r.minInnerAngleDeg).toBe(90);
      expect(r.bendRadius.mode).toBe('equal-to-shoe');
      expect(r.chemicalClearanceMm).toBe(150);
      expect(r.seal.boundaryRequired).toBe(true);
      expect(r.sourceRefs.length).toBeGreaterThan(0);
      r.sourceRefs.forEach((s, i) => expectValidSource(s, `${r.id}.sourceRefs[${i}]`));
    }
    expect(tw.support).toEqual({ nearBoxMaxMm: 900, spanMaxMm: 1500 });
    expect(jp.support).toEqual({ nearBoxMaxMm: 300, spanMaxMm: 2000 });
    expect(jp.seal.junctionBoxMaxMm).toBe(450);
    expect(tw.seal.junctionBoxMaxMm).toBe(450);
    expect(tw.seal.exdEntryMaxMm).toBe(50);
  });
});

describe('dims 只含長度、counts 只含整數', () => {
  it.each(PARTS.map((p) => [p.id, p] as const))('%s', (_id, p) => {
    for (const k of Object.keys(p.dims)) expect(k, `${p.id}: 數量鍵不可放 dims`).not.toMatch(/Count$|^hubMax/);
    for (const v of Object.values(p.counts ?? {})) expect(Number.isInteger(v) && v >= 0).toBe(true);
  });
});

describe('scenes（4 個場景）', () => {
  it('房間、區域、線槽只在非防爆場景、EX 有區界牆且 LCP 在牆外', async () => {
    const { SCENES } = await import('../../src/data/scenes');
    const ids = Object.keys(SCENES).sort();
    expect(ids).toEqual(['EX-3600', 'EX-4200', 'NX-3600', 'NX-4200']);
    for (const s of Object.values(SCENES)) {
      expect(s.roomMm.w).toBe(6600);
      expect(s.roomMm.h).toBe(6400);
      expect(s.roomMm.d).toBe(s.id.endsWith('4200') ? 4200 : 3600);
      expect(s.sourceRef.kind).toBe('design-assumption');
      expect(s.tiers.find((t) => t.kind === 'chemical')?.trapezeTopYMm).toBe(3550);
      expect(new Set(s.placements.map((p) => p.instanceId)).size).toBe(s.placements.length);
      for (const o of s.obstacles) expect(o.centerZMm + o.odMm / 2).toBeLessThan(s.roomMm.d);
      if (s.zone === 'NX') {
        expect(s.cableRack?.partId).toBe('negurosu-QR30');
        expect(s.boundaryWall).toBeUndefined();
      } else {
        expect(s.cableRack).toBeUndefined();
        const wall = s.boundaryWall!;
        const lcp = s.placements.find((p) => p.instanceId === 'LCP-01')!;
        expect(lcp.originMm.x + 700).toBeLessThan(wall.xMm - wall.thicknessMm);
        expect(lcp.zone).toBe('NX');
      }
    }
  });
});
