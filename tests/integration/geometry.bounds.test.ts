/**
 * L3 幾何整合測試（計畫書 §8.2）：每個 Geometry Builder 的 Box3 與型錄實寸（mm × 0.001）誤差 ≤ 1 mm，
 * 頂點數 > 0、索引完整、零 NaN、材質無 map；並驗證四個場景的 draw call／三角形預算。
 */
import { describe, expect, it } from 'vitest';
import { BufferGeometry, Mesh, Vector3 } from 'three';
import { traceRun } from '../../src/core/bending';
import { LEVELS } from '../../src/data/levels';
import { BENDER_SHOES, CONDUITS, PARTS, getConduit, getPart } from '../../src/data/catalog';
import { EQUIPMENT } from '../../src/data/equipment';
import { EQUIPMENT_IDS, SCENES } from '../../src/data/scenes';
import {
  allCachedMaterials,
  batchEntities,
  buildPlacedPartGeometry,
  entityWorld,
  runCenterline,
  uidAtFace,
  boundsOf,
  buildClearanceGeometry,
  buildConduitStraight,
  doorSweepTheta,
  buildEquipmentGeometry,
  buildPartGeometry,
  buildRackClampAssembly,
  buildRsgFieldBend,
  buildRunGeometry,
  buildSceneStatic,
  getClearanceMaterial,
  getLineMaterial,
  getMaterial,
  resolveRoleColor,
  type PartGeometry,
} from '../../src/core/geometry';
import type { ConduitRun, PartSpec } from '../../src/types';

const TOL = 0.001; // 1 mm（three unit）
const SQ3 = Math.sqrt(3);

function d(p: PartSpec, k: string): number {
  const v = p.dims[k];
  if (v === undefined) throw new Error(`${p.id} missing ${k}`);
  return v;
}
const maxOd = (p: PartSpec) => Math.max(...p.sizes.map((s) => getConduit(s).odMm));

/** 依型錄值（mm）獨立推算的期望邊界盒 [X, Y, Z] */
function expectedSize(p: PartSpec): [number, number, number] {
  switch (p.kind) {
    case 'rsg-coupling':
      return [d(p, 'lengthMm'), d(p, 'odMm'), d(p, 'odMm')];
    case 'rsg-locknut':
    case 'c-locknut': {
      const t = d(p, 'thicknessMm');
      const af = p.dims.acrossFlatsMm;
      return af !== undefined ? [t, af, (2 * af) / SQ3] : [t, d(p, 'gearOdMm'), d(p, 'gearOdMm')];
    }
    case 'rsg-bushing':
    case 'c-bushing': {
      const w = Math.max(d(p, 'lugOdMm'), d(p, 'headOdMm'));
      return [d(p, 'heightMm'), w, w];
    }
    case 'rsg-normal-bend': {
      const e = d(p, 'overallLengthMm') + d(p, 'conduitOdMm') / 2;
      return [e, e, d(p, 'conduitOdMm')];
    }
    case 'emt-coupling':
      return [d(p, 'lengthMm'), d(p, 'odMm'), d(p, 'odMm')];
    case 'emt-box-connector': {
      const w = Math.max(d(p, 'threadOdMm'), d(p, 'boreMm'));
      return [d(p, 'threadLengthMm') + d(p, 'sleeveLengthMm'), w, w];
    }
    case 'emt-normal-bend': {
      const e = d(p, 'overallLengthMm') + d(p, 'boreMm') / 2;
      return [e, e, d(p, 'boreMm')];
    }
    case 'emt-end-bushing':
      return [d(p, 'heightMm'), d(p, 'boreMm'), d(p, 'boreMm')];
    case 'seal-fitting': {
      const D = d(p, 'bodyOdMm');
      const L = d(p, 'lengthMm');
      const H = d(p, 'maxLateralMm');
      if (p.model.startsWith('SFT')) return [L, H, (p.counts?.closurePlugs ?? 1) >= 2 ? H : D];
      if (p.model.startsWith('SFG')) return [L, H, Math.max(D, d(p, 'domeDiaMm'))];
      return [L, Math.max(D, d(p, 'coverDiaMm')), H];
    }
    case 'ex-junction-box':
      return [d(p, 'mountPitchAMm') + d(p, 'mountHoleDiaMm'), d(p, 'heightMm'), Math.max(d(p, 'bodyDMm'), d(p, 'mountPitchBMm') + d(p, 'mountHoleDiaMm'))];
    case 'ex-nipple':
      return [d(p, 'lengthMm'), maxOd(p), maxOd(p)];
    case 'ex-union': {
      const C = d(p, 'maxOdMm');
      const B = d(p, 'hexAcrossFlatsMm');
      return [d(p, 'lengthMm'), Math.max(C, B), Math.max(C, (2 * B) / SQ3)];
    }
    case 'pull-box':
      return [d(p, 'widthMm'), d(p, 'heightMm'), d(p, 'depthMm')];
    case 'channel':
      return [d(p, 'lengthMm'), d(p, 'heightMm'), d(p, 'widthMm')];
    case 'channel-clamp':
      return [d(p, 'bandWidthMm'), d(p, 'heightAboveChannelMm'), d(p, 'widthMm')];
    case 'hanger-bolt':
      return [0, d(p, 'lengthMm'), 0];
    case 'channel-nut':
      return [d(p, 'widthMm'), d(p, 'thicknessMm'), d(p, 'lengthMm')];
    case 'hanger-fitting':
      return [d(p, 'widthMm'), 0, d(p, 'lengthMm')];
    case 'trapeze-hanger':
      return [d(p, 'lengthMm'), d(p, 'sectionHeightMm'), d(p, 'sectionWidthMm')];
    case 'cable-rack':
      return [d(p, 'lengthMm'), d(p, 'sideRailHeightMm'), d(p, 'widthMm')];
    case 'rack-conduit-bracket': {
      const rack = getPart('negurosu-QR30');
      if (p.model === 'QRPS1') return [d(p, 'widthMm'), d(rack, 'sideRailHeightMm'), d(p, 'outreachMm')];
      if (p.model === 'QRPV1') return [d(p, 'widthMm'), d(p, 'plateHeightMm'), d(p, 'outreachMm')];
      return [d(p, 'widthMm'), d(p, 'heightMm'), d(p, 'outreachMm')];
    }
    case 'pipe-rack-clip':
      return [d(p, 'bandWidthMm'), d(p, 'heightMm'), maxOd(p)];
  }
}

function checkGeometry(g: BufferGeometry, where: string) {
  const pos = g.getAttribute('position');
  expect(pos, where).toBeDefined();
  expect(pos.count, `${where}: vertex count`).toBeGreaterThan(0);
  const arr = pos.array as ArrayLike<number>;
  for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i] as number)) throw new Error(`${where}: NaN/Infinity at ${i}`);
  if (g.index) {
    const idx = g.index.array as ArrayLike<number>;
    for (let i = 0; i < idx.length; i++) expect((idx[i] as number) < pos.count, `${where}: index range`).toBe(true);
    expect(idx.length % 3, `${where}: index triangles`).toBe(0);
  } else if (g.getAttribute('normal')) {
    expect(pos.count % 3, `${where}: triangle vertices`).toBe(0);
  }
}

function checkPart(pg: PartGeometry, where: string, sizeMm: readonly [number, number, number]) {
  expect(pg.pieces.length + (pg.lines ? 1 : 0), where).toBeGreaterThan(0);
  for (const pc of pg.pieces) {
    checkGeometry(pc.geometry, `${where}/${pc.role}`);
    const mat = getMaterial(pc.role, pc.color ?? resolveRoleColor(pc.role, 'EMT', 'real')) as Mesh['material'] & { map?: unknown };
    expect(mat.map ?? null, `${where}: material map`).toBeNull();
  }
  if (pg.lines) checkGeometry(pg.lines, `${where}/lines`);
  const box = boundsOf(pg.pieces, pg.lines);
  const size = box.getSize(new (box.min.constructor as new () => typeof box.min)());
  const got = [size.x, size.y, size.z];
  sizeMm.forEach((mm, i) => {
    expect(Math.abs((got[i] as number) - mm * 0.001), `${where} axis ${'XYZ'[i]}: got ${((got[i] as number) * 1000).toFixed(2)} mm, want ${mm}`).toBeLessThanOrEqual(TOL);
  });
}

describe('conduits', () => {
  it.each(CONDUITS.map((c) => [c.id, c] as const))('%s straight 600 mm', (_id, c) => {
    checkPart(buildConduitStraight(c, 600), c.id, [600, c.odMm, c.odMm]);
  });
  it.each(BENDER_SHOES.map((s) => [s.id, s] as const))('%s 90° field bend uses shoe R', (_id, shoe) => {
    const c = getConduit(shoe.size);
    const r = c.odMm / 2;
    checkPart(buildRsgFieldBend(c, shoe, 90), shoe.id, [shoe.centerRadiusMm + r, shoe.centerRadiusMm + r, c.odMm]);
  });
  it('ConduitRun（直管＋RSG 彎＋直管）終點位置正確', () => {
    const run: ConduitRun = {
      type: 'run',
      uid: 'r1',
      size: 'G22',
      startMm: { x: 0, y: 0, z: 0 },
      startDir: { x: 1, y: 0, z: 0 },
      segments: [
        { kind: 'straight', lengthMm: 500 },
        { kind: 'bend', angleDeg: 90, radiusMm: 120, shoeId: 'cactus-BS-G22', towardDir: { x: 0, y: 1, z: 0 } },
        { kind: 'straight', lengthMm: 300 },
      ],
    };
    const g = buildRunGeometry(run, getConduit('G22'), getPart);
    const piece = g.pieces[0];
    if (!piece) throw new Error('no piece');
    checkGeometry(piece.geometry, 'run');
    const box = boundsOf(g.pieces);
    expect(box.max.x * 1000).toBeCloseTo(620 + 26.5 / 2, 0);
    expect(box.max.y * 1000).toBeCloseTo(420, 0);
  });
});

describe('parts（全部 PartSpec）', () => {
  it.each(PARTS.map((p) => [p.id, p] as const))('%s', (id, p) => {
    checkPart(buildPartGeometry(p), id, expectedSize(p));
  });

  it('SFT 兩種外形：16–28H 一個凸台、36–54H 另有ダム作業口', () => {
    const small = buildPartGeometry(getPart('shimada-SFT-22H'));
    const large = buildPartGeometry(getPart('shimada-SFT-36H'));
    expect(small.pending.map((x) => x.key)).not.toContain('damPort');
    expect(large.pending.map((x) => x.key)).toContain('damPort');
  });

  it('待確認子特徵有列出（DS02/DS03 套筒外徑、DS54 外徑、SNP 外徑、W3/8、唇邊、帶板厚、K10L 孔）', () => {
    const keys = (id: string) => buildPartGeometry(getPart(id)).pending.map((x) => x.key);
    expect(keys('pana-DS02252')).toContain('sleeveOd');
    expect(keys('pana-DS0325')).toContain('bodyOd');
    expect(keys('pana-DS5425')).toContain('outerOd');
    expect(keys('shimada-SNP-22')).toContain('outerDia');
    expect(keys('negurosu-U-ZW3-1000')).toContain('threadOd');
    expect(keys('negurosu-D1')).toContain('lip');
    expect(keys('negurosu-DC25DC22')).toContain('bandThickness');
    expect(keys('negurosu-25C22C')).toContain('bandThickness');
    expect(keys('negurosu-K10L')).toContain('holes');
  });

  it('線槽夾持兩種姿勢：上緣 QRPS1／QRPV1、下緣 K10L', () => {
    const rack = getPart('negurosu-QR30');
    const clip = getPart('negurosu-25C22C');
    const top = buildRackClampAssembly(getPart('negurosu-QRPS1'), clip, rack, 'top', 25.4);
    const vert = buildRackClampAssembly(getPart('negurosu-QRPV1'), clip, rack, 'top', 25.4);
    const bottom = buildRackClampAssembly(getPart('negurosu-K10L'), clip, rack, 'bottom', 25.4);
    expect(top.conduitCenterMm.y).toBeGreaterThan(0);
    expect(vert.conduitAxis.y).toBe(1);
    expect(bottom.conduitCenterMm.y).toBeLessThan(0);
    expect(() => buildRackClampAssembly(getPart('negurosu-K10L'), clip, rack, 'top', 25.4)).toThrow();
    for (const a of [top, vert, bottom]) for (const pc of a.pieces) checkGeometry(pc.geometry, 'assembly');
  });
});

describe('equipment', () => {
  it('四台機台 id 與 EQUIPMENT_IDS 一致', () => {
    expect(EQUIPMENT.map((e) => e.id).sort()).toEqual(Object.values(EQUIPMENT_IDS).sort());
  });
  it.each(EQUIPMENT.map((e) => [e.id, e] as const))('%s 邊界盒＝外形 W×H×D', (id, e) => {
    const off: Record<string, boolean> = {};
    for (const f of e.optionalFeatures ?? []) off[f.key] = false;
    const g = buildEquipmentGeometry(e, off);
    checkPart(g, id, [e.sizeMm.w, e.sizeMm.h, e.sizeMm.d]);
    for (const p of e.ports) {
      const n = p.normal;
      expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 6);
      expect(n.x * p.up.x + n.y * p.up.y + n.z * p.up.z).toBeCloseTo(0, 6);
    }
  });
  it('VMB RACK 框架 846 × 2400、立柱內淨寬 804', () => {
    const vmb = EQUIPMENT.find((e) => e.id === EQUIPMENT_IDS.VMB);
    const posts = vmb?.solids.filter((s) => s.id.startsWith('post-')) ?? [];
    expect(posts).toHaveLength(2);
    const [l, r] = posts;
    expect((r?.aabb.min.x ?? 0) - (l?.aabb.max.x ?? 0)).toBe(804);
  });
  it('VMB 開門扇區朝操作側（+Z）：closedDir +X、sweepDeg −90（右手定則，與 core/collision 一致）', () => {
    const vmb = EQUIPMENT.find((e) => e.id === EQUIPMENT_IDS.VMB);
    if (!vmb) throw new Error('no vmb');
    for (const c of vmb.clearances) {
      if (c.kind !== 'door-swing') continue;
      expect(c.sweepDeg).toBe(-90);
      const th = doorSweepTheta(c);
      for (const a of [th.start, th.start + th.length]) {
        expect(Math.cos(a)).toBeGreaterThanOrEqual(-1e-9); // z ≥ 0
        expect(Math.sin(a)).toBeGreaterThanOrEqual(-1e-9); // x ≥ 0（自左鉸鏈往右）
      }
    }
    const fill = buildClearanceGeometry(vmb).fill;
    fill.computeBoundingBox();
    expect((fill.boundingBox?.min.z ?? 0) * 1000).toBeGreaterThanOrEqual(141 - 1);
  });

  it('CDS 排氣可關閉（不產生幾何）', () => {
    const cds = EQUIPMENT.find((e) => e.id === EQUIPMENT_IDS.CDS);
    if (!cds) throw new Error('no cds');
    const on = boundsOf(buildEquipmentGeometry(cds, { exhaust: true }).pieces);
    const off = boundsOf(buildEquipmentGeometry(cds, { exhaust: false }).pieces);
    expect(on.max.y * 1000).toBeCloseTo(3900, 0);
    expect(off.max.y * 1000).toBeCloseTo(2242, 0);
  });
});

describe('scenes：預算與零貼圖', () => {
  it.each(Object.values(SCENES).map((s) => [s.id, s] as const))('%s', (_id, scene) => {
    const st = buildSceneStatic(scene);
    let tris = 0;
    let calls = 0;
    const count = (g: BufferGeometry, n = 1) => {
      checkGeometry(g, scene.id);
      tris += ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * n;
      calls += 1;
    };
    st.meshes.forEach((m) => count(m.geometry));
    st.instanced.forEach((m) => count(m.geometry, m.matrices.length));
    count(st.room.floor);
    count(st.room.walls);
    if (st.room.boundaryWall) count(st.room.boundaryWall.solid);
    if (st.room.outsideFloor) count(st.room.outsideFloor);
    count(st.clearance.fill);
    calls += 6; // edges、detailLines、grid、roomEdges、clearance outline、boundary edges
    expect(calls).toBeLessThanOrEqual(120);
    expect(tris).toBeLessThanOrEqual(80_000);
    expect(st.trapeze.stationsMm.length).toBeGreaterThan(0);
    expect(Boolean(scene.cableRack)).toBe(scene.zone === 'NX');
  });

  it('所有已建立材質皆無 map（零貼圖）', () => {
    getClearanceMaterial();
    getLineMaterial();
    getLineMaterial('#F59E0B', true);
    for (const m of allCachedMaterials()) expect((m as { map?: unknown }).map ?? null).toBeNull();
  });
});

describe('Wave 3：放置實體幾何（lengthMm、traceRun 一致、合併批次）', () => {
  it('PlacedPart.lengthMm 裁切 C 型鋼與全ねじボルト', () => {
    const d1 = getPart('negurosu-D1');
    const g = buildPlacedPartGeometry(d1, 4500);
    expect(boundsOf(g.pieces).getSize(new Vector3()).x * 1000).toBeCloseTo(4500, 0);
    const rod = buildPlacedPartGeometry(getPart('negurosu-U-ZW3-1000'), 3440);
    expect(boundsOf(rod.pieces, rod.lines).getSize(new Vector3()).y * 1000).toBeCloseTo(3440, 0);
    // 無 lengthMm → 型錄定尺
    expect(boundsOf(buildPlacedPartGeometry(d1).pieces).getSize(new Vector3()).x * 1000).toBeCloseTo(2500, 0);
  });

  it.each(Object.values(LEVELS).map((l) => [l!.id, l!] as const))('%s 參考解答：管路終點＝traceRun、全部實體幾何無 NaN、批次 draw calls 固定', (_id, level) => {
    for (const e of level.solution) {
      if (e.type === 'run') {
        const { end } = runCenterline(e, getPart);
        const t = traceRun(e).endMm;
        expect(Math.hypot(end.p.x - t.x, end.p.y - t.y, end.p.z - t.z)).toBeLessThan(0.01);
      }
      const w = entityWorld(e, 'real');
      expect(w.pieces.length, e.uid).toBeGreaterThan(0);
      for (const pc of w.pieces) checkGeometry(pc.geometry, e.uid);
    }
    const b = batchEntities(level.solution, 'real');
    // 每材質一個 Mesh＋輪廓／虛線／細節線各 1 → 與實體數無關
    expect(b.batches.length + 3).toBeLessThanOrEqual(16);
    let tris = 0;
    for (const x of b.batches) {
      tris += x.geometry.getAttribute('position').count / 3;
      const covered = x.ranges.reduce((a, r) => a + r.count, 0);
      expect(covered).toBe(x.geometry.getAttribute('position').count / 3);
    }
    expect(tris).toBeLessThan(60_000);
    // 三角形 → uid 回查
    const first = b.batches[0];
    if (first && first.ranges[0]) expect(uidAtFace(first, first.ranges[0].start)).toBe(first.ranges[0].uid);
  });
});
