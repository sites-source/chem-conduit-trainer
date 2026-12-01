import { describe, expect, it } from 'vitest';
import { autoRackClamp } from '../../src/core/snapping';
import { defaultZoneAt, partHalfExtentMm, RULE_KEYS, validate, type ValidationContext } from '../../src/core/validator';
import { getConduit, getPart, getShoeForSize } from '../../src/data/catalog';
import { RULE_SETS } from '../../src/data/rules';
import { SCENES } from '../../src/data/scenes';
import type { ConduitRun, ConduitSizeId, Dir3, PlacedEntity, PlacedPart, RunSegment, SceneConfig, ValidationIssue, Vec3Mm } from '../../src/types';

const X: Dir3 = { x: 1, y: 0, z: 0 };
const Y: Dir3 = { x: 0, y: 1, z: 0 };
const Z: Dir3 = { x: 0, y: 0, z: 1 };

function run(uid: string, size: ConduitSizeId, start: Vec3Mm, dir: Dir3, segments: RunSegment[], extra: Partial<ConduitRun> = {}): ConduitRun {
  return { type: 'run', uid, size, startMm: start, startDir: dir, segments, ...extra };
}
function part(uid: string, partId: string, positionMm: Vec3Mm, extra: Partial<PlacedPart> = {}): PlacedPart {
  return { type: 'part', uid, partId, positionMm, rotationDeg: { x: 0, y: 0, z: 0 }, ...extra };
}
const straight = (lengthMm: number): RunSegment => ({ kind: 'straight', lengthMm });
const rsgBend = (size: ConduitSizeId, angleDeg: number, towardDir: Dir3, radiusMm?: number, shoeId?: string): RunSegment => {
  const shoe = getShoeForSize(size);
  return { kind: 'bend', angleDeg, radiusMm: radiusMm ?? shoe.centerRadiusMm, shoeId: shoeId ?? shoe.id, towardDir };
};

const of = (issues: ValidationIssue[], key: string) => issues.filter((i) => i.ruleKey === key);
const fails = (issues: ValidationIssue[], key: string) => of(issues, key).filter((i) => i.severity === 'fail');
const sev = (issues: ValidationIssue[], key: string) => of(issues, key).map((i) => i.severity);
const v = (entities: PlacedEntity[], extra: Partial<ValidationContext> = {}) => validate({ ruleSet: 'TW_CNS', entities, ...extra });

/** 在 XZ 平面繞行的 RSG 管，角度序列；彎與彎之間有直段 */
function spiral(angles: number[]): ConduitRun {
  const segs: RunSegment[] = [straight(500)];
  let d = X;
  for (const a of angles) {
    const toward = { x: -d.z, y: 0, z: d.x };
    segs.push(rsgBend('G22', a, toward), straight(500));
    const th = (a * Math.PI) / 180;
    d = { x: d.x * Math.cos(th) + toward.x * Math.sin(th), y: 0, z: d.z * Math.cos(th) + toward.z * Math.sin(th) };
  }
  return run('sp', 'G22', { x: 0, y: 1000, z: 0 }, X, segs);
}

describe('bend.cumulative（270 pass／315 warn／360 不 fail／361 fail）', () => {
  it.each([
    [[90, 90, 90], 'pass'],
    [[90, 90, 90, 45], 'warn'],
    [[90, 90, 90, 90], 'warn'],
    [[90, 90, 90, 90, 1], 'fail'],
  ] as const)('%j → %s', (angles, expected) => {
    const issues = v([spiral([...angles])]);
    expect(sev(issues, 'bend.cumulative')).toEqual([expected]);
    const i = of(issues, 'bend.cumulative')[0]!;
    if (expected !== 'pass') {
      expect(i.measuredMm).toBe(angles.reduce((a, b) => a + b, 0));
      expect(i.focusMm).toBeDefined();
    }
    expect(i.ruleRef).toContain('360');
  });
  it('兩套規則皆可切換（以 RuleSet 物件傳入亦可）', () => {
    const r = spiral([90, 90, 90, 90, 1]);
    expect(fails(validate({ ruleSet: RULE_SETS.JP_JIS, entities: [r] }), 'bend.cumulative')[0]!.ruleSet).toBe('JP_JIS');
  });
});

describe('彎管半徑＝鞋模、EMT 不彎、銳角、推壓', () => {
  it('G22 R120 pass、R150 fail、容差內 pass、鞋模 ID 錯 fail', () => {
    const mk = (r?: number, shoe?: string) => run('b', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(300), rsgBend('G22', 90, Y, r, shoe), straight(300)]);
    expect(sev(v([mk()]), 'bend.radius-shoe')).toEqual(['pass']);
    expect(sev(v([mk(120.4)]), 'bend.radius-shoe')).toEqual(['pass']);
    const f = fails(v([mk(150)]), 'bend.radius-shoe');
    expect(f).toHaveLength(1);
    expect(f[0]!.measuredMm).toBe(150);
    expect(fails(v([mk(undefined, 'cactus-BS-G28')]), 'bend.radius-shoe')).toHaveLength(1);
  });
  it('EMT 現場彎 → fail', () => {
    const r = run('e', 'E25', { x: 0, y: 1000, z: 0 }, X, [straight(300), { kind: 'bend', angleDeg: 45, radiusMm: 150, shoeId: 'x', towardDir: Y }]);
    expect(fails(v([r]), 'bend.emt-field-bend')).toHaveLength(1);
  });
  it('內角 < 90° 銳角 fail（含連續同向彎合併）；推壓 > 90° warn', () => {
    const one = run('a', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(300), rsgBend('G22', 120, Y)]);
    const issues = v([one]);
    expect(fails(issues, 'bend.acute')[0]!.measuredMm).toBe(120);
    expect(sev(issues, 'bend.push-angle')).toEqual(['warn']);
    const two = run('a', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(300), rsgBend('G22', 60, Y), straight(0), rsgBend('G22', 60, Y)]);
    expect(fails(v([two]), 'bend.acute')).toHaveLength(1);
    const ok = run('a', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(300), rsgBend('G22', 60, Y), straight(10), rsgBend('G22', 60, Z)]);
    expect(sev(v([ok]), 'bend.acute')).toEqual(['pass']);
  });
  it('成品彎頭系統／管徑不符', () => {
    const rsgWithDs03 = run('a', 'G22', { x: 0, y: 1000, z: 0 }, X, [{ kind: 'factory-bend', partId: 'pana-DS0325', towardDir: Y }]);
    expect(fails(v([rsgWithDs03]), 'fitting.system-mix')).toHaveLength(1);
    const wrongSize = run('a', 'E25', { x: 0, y: 1000, z: 0 }, X, [{ kind: 'factory-bend', partId: 'pana-DS0319', towardDir: Y }]);
    expect(fails(v([wrongSize]), 'fitting.size-mismatch')).toHaveLength(1);
    const ok = run('a', 'E25', { x: 0, y: 1000, z: 0 }, X, [{ kind: 'factory-bend', partId: 'pana-DS0325', towardDir: Y }]);
    expect(fails(v([ok]), 'fitting.system-mix')).toHaveLength(0);
    expect(fails(v([ok]), 'bend.acute')).toHaveLength(0);
  });
});

describe('區域：EMT／線槽／非防爆零件', () => {
  const ex = SCENES['EX-4200'];
  it('防爆區 EMT → fail；區界外 EMT 不判', () => {
    const inside = run('e', 'E25', { x: 500, y: 1000, z: 500 }, X, [straight(500)]);
    expect(fails(v([inside], { scene: ex }), 'zone.emt-in-ex')).toHaveLength(1);
    const outside = run('e', 'E25', { x: -900, y: 1000, z: 500 }, X, [straight(500)]);
    expect(sev(v([outside], { scene: ex }), 'zone.emt-in-ex')).toEqual(['pass']);
    expect(defaultZoneAt(ex, { x: -151, y: 0, z: 0 })).toBe('NX');
    expect(defaultZoneAt(ex, { x: -100, y: 0, z: 0 })).toBe('EX');
    expect(defaultZoneAt(undefined, { x: 0, y: 0, z: 0 })).toBe('NX');
    expect(defaultZoneAt({ ...ex, boundaryWall: undefined } as SceneConfig, { x: -999, y: 0, z: 0 })).toBe('EX');
  });
  it('防爆區開放線槽（零件或場景）與非防爆零件 → fail', () => {
    const issues = v([part('q', 'negurosu-QR30', { x: 1000, y: 4500, z: 1100 }), part('c', 'pana-DS0125', { x: 2000, y: 1000, z: 500 }), part('s', 'shimada-SFT-22H', { x: 2000, y: 1000, z: 900 })], { scene: ex });
    expect(fails(issues, 'zone.open-rack-in-ex')).toHaveLength(1);
    expect(fails(issues, 'zone.nx-part-in-ex').map((i) => i.entityUids[0])).toEqual(['c']);
    const badScene: SceneConfig = { ...ex, cableRack: SCENES['NX-4200'].cableRack! };
    expect(fails(v([], { scene: badScene }), 'zone.open-rack-in-ex')).toHaveLength(1);
    expect(sev(v([], { scene: SCENES['NX-4200'] }), 'zone.open-rack-in-ex')).toEqual(['pass']);
  });
  it('zoneAt 可覆寫', () => {
    const r = run('e', 'E25', { x: 0, y: 0, z: 0 }, X, [straight(100)]);
    expect(fails(v([r], { zoneAt: () => 'EX' }), 'zone.emt-in-ex')).toHaveLength(1);
  });
});

describe('配件混接／管夾外徑', () => {
  const at = { x: 500, y: 1000, z: 0 };
  const g22 = run('g', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(1000)]);
  const e25 = run('e', 'E25', { x: 0, y: 1000, z: 0 }, X, [straight(1000)]);
  it('EMT 管上的 RSG 接頭 → fitting.system-mix', () => {
    expect(fails(v([e25, part('c', 'pana-DF1122', at)]), 'fitting.system-mix')).toHaveLength(1);
  });
  it('共用品番 DC25DC22 適用 E25 與 G22', () => {
    expect(fails(v([g22, part('c', 'negurosu-DC25DC22', at)]), 'clamp.od-mismatch')).toHaveLength(0);
    expect(fails(v([e25, part('c', 'negurosu-DC25DC22', at)]), 'clamp.od-mismatch')).toHaveLength(0);
  });
  it('管夾外徑不符 → clamp.od-mismatch；接頭尺寸不符 → fitting.size-mismatch；EMT 專用夾用於 RSG → system-mix', () => {
    const g28 = run('g', 'G28', { x: 0, y: 1000, z: 0 }, X, [straight(1000)]);
    const f = fails(v([g28, part('c', 'negurosu-DC25DC22', at)]), 'clamp.od-mismatch');
    expect(f).toHaveLength(1);
    expect(f[0]!.measuredMm).toBe(getConduit('G28').odMm);
    expect(fails(v([g22, part('c', 'pana-DF1128', at)]), 'fitting.size-mismatch')).toHaveLength(1);
    expect(fails(v([g22, part('c', 'negurosu-DC19', at)]), 'fitting.system-mix')).toHaveLength(1);
  });
  it('attachedTo 指定管路（即使偏離中心線）；遠離管路的零件不關聯', () => {
    const far = { x: 500, y: 2000, z: 0 };
    expect(fails(v([e25, part('c', 'pana-DF1122', far, { attachedTo: 'e' })]), 'fitting.system-mix')).toHaveLength(1);
    expect(fails(v([e25, part('c', 'pana-DF1122', far)]), 'fitting.system-mix')).toHaveLength(0);
  });
  it('未知零件 → catalog.unknown-part', () => {
    expect(fails(v([part('x', 'nope', at)]), 'catalog.unknown-part')).toHaveLength(1);
  });
});

describe('碰撞與淨空', () => {
  const nx = SCENES['NX-4200'];
  const acid = nx.obstacles.find((o) => o.id === 'chem-acid')!;
  const r = getConduit('G22').odMm / 2;
  const below = (gap: number) => run('u', 'G22', { x: 1000, y: acid.centerYMm - acid.odMm / 2 - gap - r, z: acid.centerZMm }, X, [straight(500)]);
  it('化學管表面距 140 fail／160 pass（兩套規則）', () => {
    for (const rs of ['TW_CNS', 'JP_JIS'] as const) {
      expect(fails(validate({ ruleSet: rs, entities: [below(140)], scene: nx }), 'clearance.chemical')[0]!.measuredMm).toBeCloseTo(140, 1);
      expect(fails(validate({ ruleSet: rs, entities: [below(160)], scene: nx }), 'clearance.chemical')).toHaveLength(0);
    }
  });
  it('電上化下：水平段在酸鹼管正下方 → fail；垂直段不判；側邊不判', () => {
    expect(fails(v([below(1000)], { scene: nx }), 'layout.dry-above-wet')).toHaveLength(1);
    const vertical = run('vv', 'G22', { x: 1000, y: 1000, z: acid.centerZMm }, Y, [straight(500)]);
    expect(sev(v([vertical], { scene: nx }), 'layout.dry-above-wet')).toEqual(['pass']);
    const beside = run('bs', 'G22', { x: 1000, y: 3000, z: 900 }, X, [straight(500)]);
    expect(sev(v([beside], { scene: nx }), 'layout.dry-above-wet')).toEqual(['pass']);
    expect(of(v([beside]), 'layout.dry-above-wet')).toHaveLength(0);
  });
  it('硬碰撞：穿過化學管、管路互穿；相接管路與起訖機台略過', () => {
    const through = run('t', 'G22', { x: 1000, y: acid.centerYMm, z: 1000 }, Z, [straight(600)]);
    expect(fails(v([through], { scene: nx }), 'collision.hard').length).toBeGreaterThanOrEqual(1);
    const a = run('a', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(1000)]);
    const b = run('b', 'G22', { x: 500, y: 1000, z: -500 }, Z, [straight(1000)]);
    expect(fails(v([a, b]), 'collision.hard')[0]!.entityUids).toEqual(['a', 'b']);
    const c = run('c', 'G22', { x: 1000, y: 1000, z: 0 }, X, [straight(1000)]);
    expect(fails(v([a, c]), 'collision.hard')).toHaveLength(0);
    const cab = { id: 'VMB-01/box', label: 'VMB', ownerUid: 'VMB-01', shape: { kind: 'box' as const, aabb: { min: { x: 900, y: 900, z: -100 }, max: { x: 1100, y: 1100, z: 100 } } } };
    const intoCab = run('k', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(1000)], { endPortRef: 'VMB-01/upper' });
    expect(fails(v([intoCab], { solids: [cab] }), 'collision.hard')).toHaveLength(0);
    expect(fails(v([intoCab], { solids: [{ id: cab.id, shape: cab.shape }] }), 'collision.hard')).toHaveLength(1);
    expect(fails(v([intoCab], { solids: [{ ...cab, ownerUid: 'k' }] }), 'collision.hard')).toHaveLength(0);
  });
  it('VMB 開門扇區、CDS 換桶通道 → fail', () => {
    const door = { kind: 'door-swing' as const, id: 'd', label: { zhTW: '門', ja: '', en: '' }, hingeMm: { x: 3363, y: 130, z: 401 }, radiusMm: 650, heightMm: 930, closedDir: X, sweepDeg: -90 };
    const cart = { kind: 'box' as const, id: 'c', label: { zhTW: '通道', ja: '', en: '' }, aabb: { min: { x: 1100, y: 0, z: 964 }, max: { x: 2948, y: 2000, z: 1864 } } };
    const r1 = run('r', 'G22', { x: 3000, y: 500, z: 700 }, X, [straight(1200)]);
    const issues = v([r1], { clearanceVolumes: [door, cart] });
    expect(fails(issues, 'clearance.door-swing')).toHaveLength(1);
    expect(sev(issues, 'clearance.service-box')).toEqual(['pass']);
    const r2 = run('r', 'G22', { x: 1000, y: 500, z: 1200 }, X, [straight(1200)]);
    expect(fails(v([r2], { clearanceVolumes: [cart] }), 'clearance.service-box')).toHaveLength(1);
  });
  it('開放槽上方低空跨線 fail；管架高度跨越 pass', () => {
    const tank = { id: 'TANK-01', aabb: { min: { x: 5550, y: 0, z: 100 }, max: { x: 6450, y: 700, z: 900 } } };
    const low = run('l', 'G22', { x: 5000, y: 1500, z: 500 }, X, [straight(2000)]);
    const f = fails(v([low], { scene: nx, openTanks: [tank] }), 'layout.open-tank-crossing');
    expect(f[0]!.measuredMm).toBe(800);
    const high = run('h', 'G22', { x: 5000, y: 4600, z: 500 }, X, [straight(2000)]);
    expect(sev(v([high], { scene: nx, openTanks: [tank] }), 'layout.open-tank-crossing')).toEqual(['pass']);
    expect(fails(v([high], { openTanks: [tank] }), 'layout.open-tank-crossing')).toHaveLength(1);
  });
});

describe('支持點間距（TW 900/1500 vs JP 300/2000）', () => {
  const base = (clampsAt: number[], length: number, refs: Partial<ConduitRun> = { startPortRef: 'LCP-01/top' }) => [
    part('ch', 'negurosu-D1', { x: -1000, y: 900, z: 0 }),
    run('r', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(length)], refs),
    ...clampsAt.map((x, i) => part(`c${i}`, 'negurosu-DC25DC22', { x, y: 1000, z: 0 })),
  ];
  it('近端 800／間距 1500：TW pass、JP 近端 fail', () => {
    const e = base([800, 2300], 3000);
    expect(fails(validate({ ruleSet: 'TW_CNS', entities: e }), 'support.near-box')).toHaveLength(0);
    expect(fails(validate({ ruleSet: 'TW_CNS', entities: e }), 'support.span')).toHaveLength(0);
    const jp = fails(validate({ ruleSet: 'JP_JIS', entities: e }), 'support.near-box');
    expect(jp).toHaveLength(1);
    expect(jp[0]!.measuredMm).toBe(800);
    expect(jp[0]!.ruleRef).toContain('300');
  });
  it('間距 1800：TW fail、JP pass', () => {
    const e = base([200, 2000], 2500);
    expect(fails(validate({ ruleSet: 'TW_CNS', entities: e }), 'support.span')[0]!.measuredMm).toBe(1800);
    expect(fails(validate({ ruleSet: 'JP_JIS', entities: e }), 'support.span')).toHaveLength(0);
  });
  it('終點箱體近端；無固定點', () => {
    const e = base([200], 1500, { endPortRef: 'VMB-01/upper' });
    expect(fails(validate({ ruleSet: 'TW_CNS', entities: e }), 'support.near-box')[0]!.measuredMm).toBe(1300);
    expect(fails(v(base([], 3000)), 'support.near-box')).toHaveLength(1);
    expect(fails(v(base([], 3000, {})), 'support.span')).toHaveLength(1);
    expect(fails(v(base([], 800, {})), 'support.span')).toHaveLength(0);
  });
});

describe('安裝順序 DAG', () => {
  const r = run('r', 'G22', { x: 0, y: 1000, z: 0 }, X, [straight(1000)]);
  const clamp = (extra: Partial<PlacedPart> = {}) => part('c', 'negurosu-DC25DC22', { x: 500, y: 1000, z: 0 }, extra);
  const ch = part('ch', 'negurosu-D1', { x: 500, y: 950, z: 0 });
  it('先放管後補 C 型鋼 → fail；先支撐 → pass', () => {
    expect(fails(v([r, clamp(), ch]), 'order.support-before-conduit')).toHaveLength(1);
    expect(fails(v([ch, r, clamp()]), 'order.support-before-conduit')).toHaveLength(0);
    expect(fails(v([ch, clamp({ attachedTo: 'ch' }), r]), 'order.support-before-conduit')).toHaveLength(0);
    expect(fails(v([clamp({ attachedTo: 'ch' }), ch, r]), 'order.support-before-conduit')).toHaveLength(1);
    expect(fails(v([r, clamp()]), 'order.support-before-conduit')[0]!.message).toMatch(/沒有支撐/);
    const far = part('far', 'negurosu-D1T60', { x: 5000, y: 950, z: 0 });
    expect(fails(v([ch, far, r, clamp()]), 'order.support-before-conduit')).toHaveLength(0);
    const floating = part('c2', 'negurosu-DC25DC22', { x: 500, y: 3000, z: 0 });
    expect(fails(v([r, floating, ch]), 'order.support-before-conduit')[0]!.entityUids).toEqual(['ch', 'c2']);
  });

  const ex = SCENES['EX-4200'];
  const boxPos = { x: 2000, y: 1000, z: 500 };
  const toBox = run('rsg', 'G22', { x: 1000, y: 1000, z: 500 }, X, [straight(900)]);
  const box = part('box', 'shimada-STH-1', boxPos);
  const seal = (x: number, uid = 'seal') => part(uid, 'shimada-SFT-22H', { x, y: 1000, z: 500 });
  it('防爆進線：盒 → 密封 → RSG；順序錯 fail', () => {
    expect(fails(v([box, seal(1700), toBox], { scene: ex }), 'order.ex-box-seal-rsg')).toHaveLength(0);
    expect(fails(v([box, toBox, seal(1700)], { scene: ex }), 'order.ex-box-seal-rsg')).toHaveLength(1);
    expect(fails(v([toBox, box, seal(1700)], { scene: ex }), 'order.ex-box-seal-rsg')).toHaveLength(1);
    expect(fails(v([seal(1700), box, toBox], { scene: ex }), 'order.ex-box-seal-rsg')).toHaveLength(1);
    expect(fails(v([box, toBox], { scene: ex }), 'order.ex-box-seal-rsg')).toHaveLength(0);
  });

  it('密封接頭距箱體：TW XP 450、Ex d 50、JP 450；缺密封 fail', () => {
    const near = [box, seal(1700), toBox]; // 弧長距箱端 200
    const far = [box, seal(1300), toBox]; // 600
    expect(fails(v(near, { scene: ex }), 'seal.junction-box')).toHaveLength(0);
    expect(fails(v(far, { scene: ex }), 'seal.junction-box')[0]!.measuredMm).toBe(600);
    expect(fails(validate({ ruleSet: 'JP_JIS', entities: far, scene: ex }), 'seal.junction-box')).toHaveLength(1);
    expect(fails(v(near, { scene: ex, boxProtection: { box: 'Exd' } }), 'seal.junction-box')).toHaveLength(1);
    expect(fails(validate({ ruleSet: 'JP_JIS', entities: near, scene: ex, boxProtection: { box: 'Exd' } }), 'seal.junction-box')).toHaveLength(0);
    expect(fails(v([box, toBox], { scene: ex }), 'seal.junction-box')[0]!.message).toMatch(/未裝/);
    const toPort = run('p', 'G22', { x: 4000, y: 900, z: 271 }, X, [straight(500)], { endPortRef: 'VMB-02/lower' });
    expect(fails(v([toPort], { scene: ex }), 'seal.junction-box')).toHaveLength(1);
    expect(of(v([toPort], { scene: SCENES['NX-4200'] }), 'seal.junction-box')).toHaveLength(0);
  });

  it('管端：EMT 缺護口 fail、有 DS54／DS02 pass；RSG 入 STH-1 pass', () => {
    const e = run('e', 'E25', { x: 0, y: 1000, z: 0 }, X, [straight(1000)]);
    expect(fails(v([e]), 'fitting.end-bushing')).toHaveLength(2);
    expect(fails(v([e, part('b1', 'pana-DS5425', { x: 0, y: 1000, z: 0 }), part('b2', 'pana-DS02252', { x: 1000, y: 1000, z: 0 })]), 'fitting.end-bushing')).toHaveLength(0);
    const f = fails(v([box, seal(1700), toBox], { scene: ex }), 'fitting.end-bushing');
    expect(f.map((i) => i.message)).toEqual([expect.stringMatching(/起點/)]);
  });
});

describe('區界密封（EX 場景左牆）', () => {
  const ex = SCENES['EX-4200'];
  const cross = (segs: RunSegment[] = [straight(1700)]) => run('w', 'G22', { x: -700, y: 1600, z: 250 }, X, segs);
  const at = (uid: string, id: string, x: number) => part(uid, id, { x, y: 1600, z: 250 });
  it('無密封 fail；牆邊密封 pass（兩套規則）', () => {
    for (const rs of ['TW_CNS', 'JP_JIS'] as const) {
      expect(fails(validate({ ruleSet: rs, entities: [cross()], scene: ex }), 'seal.boundary')).toHaveLength(1);
      const ok = validate({ ruleSet: rs, entities: [cross(), at('s', 'shimada-SFT-22H', 50)], scene: ex });
      expect(fails(ok, 'seal.boundary')).toHaveLength(0);
      expect(sev(ok, 'seal.boundary-fitting-between')).toEqual(['pass']);
    }
  });
  it('密封與牆之間有接頭（含成品彎頭）→ fail', () => {
    const f = fails(v([cross(), at('s', 'shimada-SFT-22H', 300), at('u', 'shimada-SUM-22L', 150)], { scene: ex }), 'seal.boundary-fitting-between');
    expect(f[0]!.entityUids).toEqual(['s', 'u']);
    const withBend = cross([straight(800), { kind: 'factory-bend', partId: 'pana-DF1322', towardDir: Z }, straight(500)]);
    const seal = part('s', 'shimada-SFT-22H', { x: 100 + 110 + 70, y: 1600, z: 250 + 110 + 70 + 200 });
    expect(fails(v([withBend, seal], { scene: ex }), 'seal.boundary-fitting-between')).toHaveLength(1);
  });
  it('NX 場景與未穿牆管路不檢查', () => {
    expect(of(v([cross()], { scene: SCENES['NX-4200'] }), 'seal.boundary')).toHaveLength(0);
    expect(of(v([run('n', 'G22', { x: 500, y: 1600, z: 250 }, X, [straight(500)])], { scene: ex }), 'seal.boundary')).toHaveLength(0);
  });
});

describe('QR 線槽扣件', () => {
  const nx = SCENES['NX-4200'];
  const rack = nx.cableRack!;
  const r = getConduit('E25').odMm / 2;
  const riser = run('up', 'E25', { x: 3000, y: 2400, z: rack.zFromMm - 30 - r }, Y, [straight(rack.bottomYMm + 100 - 2400)]);
  it('EMT 接近 QR 親桁缺扣件 → fail；依 autoRackClamp 配置 → pass（上／下緣皆可）', () => {
    expect(fails(v([riser], { scene: nx }), 'rack.clamp-missing')).toHaveLength(1);
    for (const side of ['top', 'bottom'] as const) {
      const [pl] = autoRackClamp(riser, rack, side);
      const entities = [riser, part('br', pl!.bracket.partId, pl!.bracket.positionMm, { rackClampSide: side }), part('cl', pl!.clip.partId, pl!.clip.positionMm, { rackClampSide: side })];
      const issues = v(entities, { scene: nx });
      expect(fails(issues, 'rack.clamp-missing')).toHaveLength(0);
      expect(sev(issues, 'rack.bracket-side')).toEqual(['pass']);
    }
    const [pl] = autoRackClamp(riser, rack, 'top');
    const onlyClip = fails(v([riser, part('cl', pl!.clip.partId, pl!.clip.positionMm)], { scene: nx }), 'rack.clamp-missing');
    expect(onlyClip[0]!.message).toMatch(/支持金具/);
    const onlyBr = fails(v([riser, part('br', pl!.bracket.partId, pl!.bracket.positionMm)], { scene: nx }), 'rack.clamp-missing');
    expect(onlyBr[0]!.message).toMatch(/クリップ/);
  });
  it('上緣用 K10L、下緣用 QRPS1 → rack.bracket-side fail', () => {
    const issues = v([part('a', 'negurosu-K10L', { x: 0, y: 4600, z: 1100 }, { rackClampSide: 'top' }), part('b', 'negurosu-QRPS1', { x: 0, y: 4500, z: 1100 }, { rackClampSide: 'bottom' }), part('c', 'negurosu-QRPS1', { x: 0, y: 4600, z: 1100 })], { scene: nx });
    expect(fails(issues, 'rack.bracket-side').map((i) => i.entityUids[0])).toEqual(['a', 'b']);
  });
  it('遠離線槽的 EMT 與 RSG 不要求扣件', () => {
    const far = run('f', 'E25', { x: 3000, y: 1000, z: 500 }, Y, [straight(500)]);
    expect(of(v([far], { scene: nx }), 'rack.clamp-missing')).toHaveLength(0);
    const rsg = { ...riser, size: 'G22' as const };
    expect(of(v([rsg], { scene: nx }), 'rack.clamp-missing')).toHaveLength(0);
  });
});

describe('輸出格式', () => {
  it('includePass=false 只輸出 warn/fail；每筆有 ruleRef 與 ruleSet', () => {
    const issues = v([spiral([90, 90, 90, 45])], { includePass: false });
    expect(issues.every((i) => i.severity !== 'pass')).toBe(true);
    expect(issues.every((i) => i.ruleRef.length > 0 && i.ruleSet === 'TW_CNS')).toBe(true);
    expect(v([])).toEqual([]);
  });
  it('RULE_KEYS 唯一；ruleRef 皆可產生；partHalfExtentMm 取 catalog', () => {
    expect(new Set(RULE_KEYS).size).toBe(RULE_KEYS.length);
    expect(partHalfExtentMm(getPart('shimada-STH-1'))).toBe(Math.max(...Object.values(getPart('shimada-STH-1').dims)) / 2);
  });
});
