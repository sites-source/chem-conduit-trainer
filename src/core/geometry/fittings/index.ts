/**
 * [3D BIM Dev] T2-2 配件幾何（Panasonic 有牙／無牙配件、島田 SFT/SFG/SFD、SNP、SUM）。
 * 軸向配件一律沿 +X。只使用 PartSpec.dims（與對應管徑的 ConduitSpec）中的型錄值；
 * 型錄未標的子特徵依 Gate 1 第 4 輪決議「建模前再確認」→ 不建模或僅以半透明包絡（role 'pending'）示意。
 */
import { Vector3 } from 'three';
import { getConduit } from '../../../data/catalog';
import type { PartSpec } from '../../../types';
import {
  arcPath,
  circleLineMm,
  circlePath,
  circleShape,
  extrude,
  hexShape,
  linesFromMm,
  mergeAll,
  sweepTube,
  tubeX,
  type PathPoint,
} from '../primitives';
import type { GeoPiece, PartGeometry, PendingFeature } from '../types';

export function dim(spec: PartSpec, key: string): number {
  const v = spec.dims[key];
  if (v === undefined || !Number.isFinite(v)) throw new Error(`${spec.id}: missing dims.${key}`);
  return v;
}

/** 適用管徑中最大的管外徑（型錄 ConduitSpec） */
export function maxConduitOd(spec: PartSpec): number {
  return Math.max(...spec.sizes.map((sz) => getConduit(sz).odMm));
}

const P = (key: string, label: string, handling: PendingFeature['handling'] = 'omitted'): PendingFeature => ({ key, label, handling });

// ───────── RSG／C 系列 ─────────

export function buildRsgCoupling(spec: PartSpec): PartGeometry {
  const od = dim(spec, 'odMm');
  const L = dim(spec, 'lengthMm');
  const bore = maxConduitOd(spec);
  return {
    pieces: [{ role: 'body', geometry: tubeX(od / 2, bore / 2, -L / 2, L / 2) }],
    pending: [P('internalThreadLength', '內螺紋長（型錄未標）')],
    notes: [`內孔以適用管外徑 φ${bore}（型錄管材值）表示`],
  };
}

/** rsg-locknut／c-locknut：六角（acrossFlatsMm）或歯車（gearOdMm） */
export function buildLocknut(spec: PartSpec): PartGeometry {
  const t = dim(spec, 'thicknessMm');
  const bore = maxConduitOd(spec);
  const af = spec.dims.acrossFlatsMm;
  const pending: PendingFeature[] = [P('notches', `缺口（寬 E=${dim(spec, 'notchWidthMm')}）數量／深度未載，未建模`)];
  if (af !== undefined) {
    const sh = hexShape(af);
    sh.holes.push(circlePath(bore / 2));
    return { pieces: [{ role: 'body', geometry: extrude(sh, 'x', -t / 2, t / 2) }], pending, notes: [`六角型：對邊 D=${af}（Gate 1 Q13）；內孔＝管外徑 φ${bore}`] };
  }
  const gd = dim(spec, 'gearOdMm');
  const ga = dim(spec, 'gearRootDiaMm');
  const sh = circleShape(gd / 2);
  sh.holes.push(circlePath(bore / 2));
  const ring = [
    ...circleLineMm(new Vector3(t / 2, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), ga / 2),
    ...circleLineMm(new Vector3(-t / 2, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), ga / 2),
  ];
  pending.push(P('gearTeeth', '歯車齒數／齒形未載 → 以外徑 D 圓盤＋齒根 φA 刻線表示', 'envelope'));
  return {
    pieces: [{ role: 'body', geometry: extrude(sh, 'x', -t / 2, t / 2) }],
    lines: linesFromMm(ring),
    pending,
    notes: [`歯車型：外徑 D=${gd}、齒根 φA=${ga}`],
  };
}

/** rsg-bushing／c-bushing：凸耳外接徑 A 的圓柱包絡；DFZ15 上段為絕緣蓋 φD */
export function buildBushing(spec: PartSpec): PartGeometry {
  const A = dim(spec, 'lugOdMm');
  const D = dim(spec, 'headOdMm');
  const H = dim(spec, 'heightMm');
  const bore = dim(spec, 'boreMm');
  const h1 = spec.dims.bodyHeightMm;
  const pieces: GeoPiece[] = [];
  if (h1 !== undefined) {
    pieces.push({ role: 'body', geometry: tubeX(A / 2, bore / 2, 0, h1) });
    pieces.push({ role: 'insulator', geometry: tubeX(D / 2, bore / 2, h1, H) });
  } else {
    pieces.push({ role: spec.model.startsWith('DS15') ? 'insulator' : 'body', geometry: tubeX(A / 2, bore / 2, 0, H) });
  }
  return {
    pieces,
    pending: [P('lugs', `凸耳個數／形狀未載 → 以外接徑 A=${A} 圓柱包絡表示`, 'envelope')],
    notes: h1 !== undefined ? [`本體 H1=${h1}、含絕緣蓋 H2=${H}、頭部 φD=${D}`] : [`H=${H}、頭部 φD=${D}`],
  };
}

/**
 * 90° 彎頭中心線：管口 A 在 (L,0,0)、角點在原點、管口 B 在 (0,L,0)。
 * 段：[直腳 A 尾段 L1]、[直腳 A 其餘＋R 弧＋直腳 B 其餘]、[直腳 B 尾段 L1]
 */
function normalBendPaths(R: number, L: number, L1: number): PathPoint[][] {
  const tA = new Vector3(-1, 0, 0);
  const tB = new Vector3(0, 1, 0);
  const a0 = { p: new Vector3(L, 0, 0), t: tA };
  const a1 = { p: new Vector3(L - L1, 0, 0), t: tA };
  const arc = arcPath(new Vector3(R, 0, 0), tA, new Vector3(0, 1, 0), R, 90);
  const b1 = { p: new Vector3(0, L - L1, 0), t: tB };
  const b0 = { p: new Vector3(0, L, 0), t: tB };
  return [[a0, a1], [a1, ...arc, b1], [b1, b0]];
}

export function buildRsgNormalBend(spec: PartSpec): PartGeometry {
  const od = dim(spec, 'conduitOdMm');
  const R = dim(spec, 'centerRadiusMm');
  const L = dim(spec, 'overallLengthMm');
  const L1 = dim(spec, 'threadLengthMm');
  const [pa, pb, pc] = normalBendPaths(R, L, L1) as [PathPoint[], PathPoint[], PathPoint[]];
  const up = new Vector3(0, 1, 0);
  const a = sweepTube(pa, od / 2, 0, up);
  const b = sweepTube(pb, od / 2, 0, a.endNormal);
  const c = sweepTube(pc, od / 2, 0, b.endNormal);
  return {
    pieces: [
      { role: 'thread', geometry: mergeAll([a.geometry, c.geometry]) },
      { role: 'body', geometry: b.geometry },
    ],
    pending: [P('bore', '內徑（DF13 型錄未標）→ 端面以實心表示')],
    notes: [`R=${R}、L2=${dim(spec, 'legLengthMm')}、螺紋 L1=${L1}、L=${L}`],
  };
}

// ───────── EMT ねじなし ─────────

export function buildEmtCoupling(spec: PartSpec): PartGeometry {
  const L = dim(spec, 'lengthMm');
  return {
    pieces: [{ role: 'body', geometry: tubeX(dim(spec, 'odMm') / 2, dim(spec, 'boreMm') / 2, -L / 2, L / 2) }],
    pending: [P('setScrews', `止めねじ ×${spec.counts?.setScrews ?? '?'}（頭部尺寸未載），未建模`)],
    notes: ['外徑＝φd＋2t（型錄計算值）'],
  };
}

export function buildEmtBoxConnector(spec: PartSpec): PartGeometry {
  const L1 = dim(spec, 'threadLengthMm');
  const L2 = dim(spec, 'sleeveLengthMm');
  const thOd = dim(spec, 'threadOdMm');
  const minBore = dim(spec, 'minBoreMm');
  const bore = dim(spec, 'boreMm');
  return {
    pieces: [
      { role: 'thread', geometry: tubeX(thOd / 2, minBore / 2, 0, L1) },
      { role: 'pending', geometry: tubeX(bore / 2, minBore / 2, -L2, 0) },
    ],
    pending: [
      P('sleeveOd', `管側套筒外徑（DS02 型錄未標）→ 以承管內徑 φ${bore} × L2=${L2} 半透明包絡示意`, 'envelope'),
      P('setScrew', '止めねじ／アースねじ未建模'),
    ],
    notes: [`箱側 C 螺紋 φ${thOd} × L1=${L1}（實寸）`],
  };
}

export function buildEmtNormalBend(spec: PartSpec): PartGeometry {
  const bore = dim(spec, 'boreMm');
  const R = dim(spec, 'centerRadiusMm');
  const L = dim(spec, 'overallLengthMm');
  const L1 = dim(spec, 'sleeveLengthMm');
  const paths = normalBendPaths(R, L, L1);
  let n: Vector3 | undefined = new Vector3(0, 1, 0);
  const geos = paths.map((p) => {
    const r = sweepTube(p, bore / 2, 0, n);
    n = r.endNormal;
    return r.geometry;
  });
  return {
    pieces: [{ role: 'pending', geometry: mergeAll(geos) }],
    pending: [
      P('bodyOd', `彎管本體外徑與套筒外徑（DS03 型錄未標）→ 以套筒內徑 φ${bore} 沿中心線（R=${R}、L=${L}）半透明包絡示意`, 'envelope'),
      P('setScrews', '止めねじ未建模'),
    ],
    notes: [`R=${R}、L2=${dim(spec, 'legLengthMm')}、套筒 L1=${L1}、本體壁厚 t=${dim(spec, 'wallMm')}`],
  };
}

export function buildEmtEndBushing(spec: PartSpec): PartGeometry {
  const H = dim(spec, 'heightMm');
  return {
    pieces: [{ role: 'pending', geometry: tubeX(dim(spec, 'boreMm') / 2, dim(spec, 'insulatorBoreMm') / 2, 0, H) }],
    pending: [P('outerOd', `外徑（DS54 型錄未標）→ 以承管內徑 φd1=${dim(spec, 'boreMm')} × L=${H} 半透明包絡示意`, 'envelope')],
    notes: [`套筒 L1=${dim(spec, 'sleeveLengthMm')}、絕緣口 φd2=${dim(spec, 'insulatorBoreMm')}`],
  };
}

// ───────── 島田 防爆 ─────────

export function buildSealFitting(spec: PartSpec): PartGeometry {
  const D = dim(spec, 'bodyOdMm');
  const L = dim(spec, 'lengthMm');
  const H = dim(spec, 'maxLateralMm');
  const body = tubeX(D / 2, 0, -L / 2, L / 2);
  const type = spec.model.slice(0, 3);
  if (type === 'SFT') {
    // 斜向注入口凸台：凸台徑未載 → 示意徑 D/2，伸出量使含凸台最大寬＝(H)
    const bd = D / 2;
    const c45 = Math.SQRT1_2;
    const len = (H - D / 2 - (bd / 2) * c45) / c45;
    const dir = new Vector3(-c45, c45, 0);
    const start = new Vector3(L / 4, 0, 0);
    const boss = sweepTube([{ p: start, t: dir }, { p: start.clone().add(dir.clone().multiplyScalar(len)), t: dir }], bd / 2, 0).geometry;
    const pendingGeos = [boss];
    const pending = [P('injectionBoss', `斜向注入口凸台徑／角度未載 → 以示意徑 φ${bd}、約 45°、最大寬 (H)=${H} 包絡示意`, 'envelope')];
    const large = (spec.counts?.closurePlugs ?? 1) >= 2;
    if (large) {
      // 36H 以上：正面ダム作業口（尺寸未載）→ 沿 +Z 示意至最大寬 (H)
      const dam = sweepTube(
        [
          { p: new Vector3(0, 0, 0), t: new Vector3(0, 0, 1) },
          { p: new Vector3(0, 0, H - D / 2), t: new Vector3(0, 0, 1) },
        ],
        bd / 2,
        0,
      ).geometry;
      pendingGeos.push(dam);
      pending.push(P('damPort', '正面ダム作業口（36H 以上，尺寸未載）→ 半透明包絡示意', 'envelope'));
    }
    return {
      pieces: [
        { role: 'ex-body', geometry: body },
        { role: 'pending', geometry: mergeAll(pendingGeos) },
      ],
      pending,
      notes: [large ? '外形 B（36–54H：斜向注入口＋正面ダム作業口，圖番 FC00027）' : '外形 A（16–28H：僅斜向注入口，圖番 FC00025）', `φD=${D}、L=${L}、(H)=${H}`],
    };
  }
  if (type === 'SFG') {
    const B = dim(spec, 'domeDiaMm');
    const A = dim(spec, 'domeSeatHeightMm');
    const top = H - D / 2;
    const dome = sweepTube(
      [
        { p: new Vector3(0, 0, 0), t: new Vector3(0, 1, 0) },
        { p: new Vector3(0, top, 0), t: new Vector3(0, 1, 0) },
      ],
      B / 2,
      0,
    ).geometry;
    const seat = circleLineMm(new Vector3(0, A - D / 2, 0), new Vector3(1, 0, 0), new Vector3(0, 0, 1), B / 2);
    return {
      pieces: [{ role: 'ex-body', geometry: mergeAll([body, dome]) }],
      lines: linesFromMm(seat),
      pending: [P('sidePlug', '側面クローズアッププラグ（ダム作業口）尺寸未載，未建模')],
      notes: [`圓頂 φB=${B} 以直立圓柱近似至總高 (H)=${H}；座面高 A=${A} 以刻線標示（近似）`],
    };
  }
  // SFD
  const A = dim(spec, 'coverDiaMm');
  const cover = sweepTube(
    [
      { p: new Vector3(0, 0, 0), t: new Vector3(0, 0, 1) },
      { p: new Vector3(0, 0, H - D / 2), t: new Vector3(0, 0, 1) },
    ],
    A / 2,
    0,
  ).geometry;
  return {
    pieces: [{ role: 'ex-body', geometry: mergeAll([body, cover]) }],
    pending: [P('drainPin', '底部ドレン用ピン尺寸未載，未建模')],
    notes: [`側面カバー φA=${A}，自管背面至カバー前端 H=${H}（以圓柱包絡近似）`],
  };
}

export function buildExNipple(spec: PartSpec): PartGeometry {
  const L = dim(spec, 'lengthMm');
  const S = dim(spec, 'threadLengthMm');
  const od = maxConduitOd(spec);
  return {
    pieces: [{ role: 'pending', geometry: tubeX(od / 2, 0, -L / 2, L / 2) }],
    lines: linesFromMm([
      ...circleLineMm(new Vector3(-L / 2 + S, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), od / 2),
      ...circleLineMm(new Vector3(L / 2 - S, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), od / 2),
    ]),
    pending: [P('outerDia', `SNP 外徑（型錄 φD 定義不明）→ 以適用管外徑 φ${od} × L=${L} 半透明包絡示意`, 'envelope')],
    notes: [`全長 L=${L}、兩端螺紋 S=${S}（刻線）`],
  };
}

export function buildExUnion(spec: PartSpec): PartGeometry {
  const C = dim(spec, 'maxOdMm');
  const B = dim(spec, 'hexAcrossFlatsMm');
  const L = dim(spec, 'lengthMm');
  const s1 = spec.dims.s1Mm ?? 0;
  const a = (L - s1) / 2;
  const x0 = -L / 2;
  const hex = hexShape(B);
  const bore = spec.dims.phiDMm;
  if (bore !== undefined) hex.holes.push(circlePath(bore / 2));
  const od = maxConduitOd(spec);
  const pieces: GeoPiece[] = [
    { role: 'ex-body', geometry: mergeAll([tubeX(C / 2, bore !== undefined ? bore / 2 : 0, x0, x0 + a), extrude(hex, 'x', x0 + a, L / 2 - s1)]) },
  ];
  if (s1 > 0) pieces.push({ role: 'pending', geometry: tubeX(od / 2, 0, L / 2 - s1, L / 2) });
  return {
    pieces,
    pending: [
      P('layout', '圓形部 φC 與六角部 B 的軸向分配未載 → 各占本體一半（近似）', 'envelope'),
      P('maleThreadOd', `オスねじ端外徑未載 → 以適用管外徑 φ${od} × S1=${s1} 半透明包絡示意`, 'envelope'),
    ],
    notes: [`最大外徑 φC=${C}、六角 B=${B}、全長 L=${L}`],
  };
}

/** 依 PartSpec.kind 選擇的配件建構器（fittings 範圍） */
export const FITTING_BUILDERS = {
  'rsg-coupling': buildRsgCoupling,
  'rsg-locknut': buildLocknut,
  'c-locknut': buildLocknut,
  'rsg-bushing': buildBushing,
  'c-bushing': buildBushing,
  'rsg-normal-bend': buildRsgNormalBend,
  'emt-coupling': buildEmtCoupling,
  'emt-box-connector': buildEmtBoxConnector,
  'emt-normal-bend': buildEmtNormalBend,
  'emt-end-bushing': buildEmtEndBushing,
  'seal-fitting': buildSealFitting,
  'ex-nipple': buildExNipple,
  'ex-union': buildExUnion,
} as const;

