/**
 * T3-4 法規檢核與安裝順序 DAG（純 TS）。所有門檻讀自 RULE_SETS；所有尺寸讀自 catalog。
 *
 * 位置慣例（與 3D／UI 共用的假設，見完卡回報）：
 * - 管上零件（接頭、密封接頭、管夾、パイラッククリップ）positionMm＝管中心線上的點。
 * - 箱體（STH-1、拉線盒）positionMm＝箱體中心。
 * - entities 陣列順序＝安裝順序（store 依加入順序保存）。
 */
import { findPart, getConduit, getShoeForSize } from '../../data/catalog';
import { RULE_SETS } from '../../data/rules';
import type {
  AabbMm,
  ClearanceVolume,
  ConduitRun,
  ConduitSpec,
  PartKind,
  PartSpec,
  PlacedEntity,
  PlacedPart,
  RuleSet,
  RuleSetId,
  SceneConfig,
  Severity,
  ValidationIssue,
  Vec3Mm,
  Zone,
} from '../../types';
import { cumulativeBendDeg, factoryBendGeometry, sameDirection, traceRun, type TracedRun, validatePushAngle } from '../bending';
import { dist, norm, pointAtArcLength, projectOntoPolyline, sub } from '../bending/vec';
import { checkClearanceVolume, checkKeepout, type CollisionSolid, obstacleSolid, shapeDistance } from '../collision';
import { autoRackClamp, RACK_SNAP_ZONE_MM } from '../snapping';

export type BoxProtection = 'XP' | 'Exd' | 'Exe';

export interface ValidationContext {
  ruleSet: RuleSetId | RuleSet;
  /** 依安裝順序 */
  entities: readonly PlacedEntity[];
  scene?: SceneConfig;
  /** 額外剛體（機台 solids 世界座標、吊架等） */
  solids?: readonly CollisionSolid[];
  /** 淨空量體（世界座標） */
  clearanceVolumes?: readonly ClearanceVolume[];
  /** 開放藥液槽（世界 AABB，max.y＝液面／槽頂） */
  openTanks?: readonly { id: string; aabb: AabbMm }[];
  /** 箱體防爆型式（key＝零件 uid 或 portRef）；未指定視為 XP（TW §475 450mm） */
  boxProtection?: Readonly<Record<string, BoxProtection>>;
  /** 區域判定覆寫；預設依 scene.zone 與 boundaryWall */
  zoneAt?: (p: Vec3Mm) => Zone;
  /** 是否為每條已檢核且無違規的規則輸出一筆 pass（預設 true） */
  includePass?: boolean;
  /** 硬碰撞數值容差（mm），預設 0.5 */
  contactToleranceMm?: number;
}

export const RULE_KEYS = [
  'bend.cumulative',
  'bend.radius-shoe',
  'bend.emt-field-bend',
  'bend.acute',
  'bend.push-angle',
  'collision.hard',
  'clearance.chemical',
  'clearance.door-swing',
  'clearance.service-box',
  'layout.dry-above-wet',
  'layout.open-tank-crossing',
  'zone.emt-in-ex',
  'zone.open-rack-in-ex',
  'zone.nx-part-in-ex',
  'fitting.system-mix',
  'fitting.size-mismatch',
  'clamp.od-mismatch',
  'fitting.end-bushing',
  'support.near-box',
  'support.span',
  'order.support-before-conduit',
  'order.ex-box-seal-rsg',
  'rack.clamp-missing',
  'rack.bracket-side',
  'seal.boundary',
  'seal.boundary-fitting-between',
  'seal.junction-box',
  'catalog.unknown-part',
] as const;
export type RuleKey = (typeof RULE_KEYS)[number];

const INLINE_KINDS: readonly PartKind[] = [
  'rsg-coupling',
  'rsg-locknut',
  'rsg-bushing',
  'rsg-normal-bend',
  'emt-coupling',
  'emt-box-connector',
  'emt-normal-bend',
  'emt-end-bushing',
  'c-locknut',
  'c-bushing',
  'seal-fitting',
  'ex-nipple',
  'ex-union',
];
const CLAMP_KINDS: readonly PartKind[] = ['channel-clamp', 'pipe-rack-clip'];
const STRUCT_KINDS: readonly PartKind[] = ['channel', 'trapeze-hanger'];
const BOX_KINDS: readonly PartKind[] = ['ex-junction-box', 'pull-box'];
/** 管端可接受的保護／連接零件 */
const END_KINDS: Record<'EMT' | 'RSG', readonly PartKind[]> = {
  EMT: ['emt-end-bushing', 'emt-box-connector', 'emt-coupling'],
  RSG: ['rsg-bushing', 'rsg-locknut', 'rsg-coupling', 'ex-union', 'ex-nipple', 'seal-fitting', 'ex-junction-box'],
};

interface RunInfo {
  run: ConduitRun;
  idx: number;
  spec: ConduitSpec;
  trace: TracedRun;
  r: number;
}
interface PartInfo {
  part: PlacedPart;
  idx: number;
  spec: PartSpec;
  run?: RunInfo;
  /** 在所屬管路上的弧長位置 */
  s?: number;
}
interface EndInfo {
  run: RunInfo;
  which: 'start' | 'end';
  p: Vec3Mm;
  s: number;
  portRef?: string;
  box?: PartInfo;
}

/** 零件最大外形之半（catalog dims 最大值 / 2），作為「位於附近」的容差 */
export function partHalfExtentMm(spec: PartSpec): number {
  return Math.max(0, ...Object.values(spec.dims)) / 2;
}

/** 沿中心線幾何取樣步長（mm；數值取樣精度，非法規值） */
const SAMPLE_STEP_MM = 25;

/** 折線加密：每段以 ≤ step 的間距插點 */
export function densify(points: readonly Vec3Mm[], step: number): Vec3Mm[] {
  const out: Vec3Mm[] = points.length ? [points[0]!] : [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

export function defaultZoneAt(scene: SceneConfig | undefined, p: Vec3Mm): Zone {
  if (!scene || scene.zone !== 'EX') return 'NX';
  const w = scene.boundaryWall;
  return w && p.x < w.xMm - w.thicknessMm ? 'NX' : 'EX';
}

function ruleRefText(key: RuleKey, rs: RuleSet): string {
  const L = rs.label;
  switch (key) {
    case 'bend.cumulative':
      return `${L}：兩拉線盒間累計彎角 ≤ ${rs.cumulativeBend.failAboveDeg}°（> ${rs.cumulativeBend.warnAboveDeg}° 實務警告）`;
    case 'bend.radius-shoe':
      return `Gate 1 R6：RSG 彎曲中心半徑＝CACTUS BS-G 鞋模 R（容差 ±${rs.bendRadius.toleranceMm} mm）`;
    case 'bend.emt-field-bend':
      return 'Gate 1 決議 1：EMT 不現場彎管，方向變化一律用 DS03 成品彎頭';
    case 'bend.acute':
      return `${L}：不得有銳角彎（內角 < ${rs.minInnerAngleDeg}°）`;
    case 'bend.push-angle':
      return 'CACTUS BS-G 鞋模單次推壓上限（maxAnglePerPushDeg）';
    case 'collision.hard':
      return '計畫書 §7.1-2：零實體穿透';
    case 'clearance.chemical':
      return `${L}：電管與酸鹼／溶劑化學管表面淨距 ≥ ${rs.chemicalClearanceMm} mm`;
    case 'clearance.door-swing':
      return '計畫書 §7.1-2：禁入 VMB 前門掃掠淨空區';
    case 'clearance.service-box':
      return '計畫書 §7.1-2：禁入 CDS 桶車維修通道';
    case 'layout.dry-above-wet':
      return '計畫書 §7.1-2 電上化下：電線管水平段不得位於酸鹼化學管正下方';
    case 'layout.open-tank-crossing':
      return '計畫書 §7.1-5：禁止無防護於開放藥液槽／緩衝槽正上方低空跨線';
    case 'zone.emt-in-ex':
      return '計畫書 §7.1-3：防爆區全段 RSG 厚鋼電線管，禁用 EMT';
    case 'zone.open-rack-in-ex':
      return '計畫書 §7.1-3：防爆區不得設開放式線槽';
    case 'zone.nx-part-in-ex':
      return '型錄適用區域（PartSpec.zones）：非防爆零件不得用於防爆區';
    case 'fitting.system-mix':
      return '計畫書 §7.1-3：禁止 EMT／RSG 跨系統混接配件';
    case 'fitting.size-mismatch':
      return '型錄適用管徑（PartSpec.sizes）：配件須與管徑相符';
    case 'clamp.od-mismatch':
      return '計畫書 §7.1-3：管束須匹配實際外徑（型錄適用管徑）';
    case 'fitting.end-bushing':
      return '計畫書 §7.1-4：管端須有護口／盒接頭／接頭保護';
    case 'support.near-box':
      return `${L}：箱體近端固定點 ≤ ${rs.support.nearBoxMaxMm} mm`;
    case 'support.span':
      return `${L}：管段固定點間距 ≤ ${rs.support.spanMaxMm} mm`;
    case 'order.support-before-conduit':
      return '計畫書 §7.1-4 安裝順序：支撐結構必先於管束與電管';
    case 'order.ex-box-seal-rsg':
      return '計畫書 §7.1-4 安裝順序：防爆盒 → 密封接頭 → RSG 厚鋼管';
    case 'rack.clamp-missing':
      return '計畫書 §7.1-4：EMT 接至 QR 線槽必有支持金具＋パイラッククリップ扣固';
    case 'rack.bracket-side':
      return 'Gate 1 R5：線槽上緣 QRPS1／QRPV1、下緣 K10L（公司實務作法）';
    case 'seal.boundary':
      return `${L}：防爆區界穿越處必須裝密封接頭`;
    case 'seal.boundary-fitting-between':
      return 'NIIS-TR-No.39 4233(1)：區界密封接頭與牆之間不得有其他接頭';
    case 'seal.junction-box':
      return `${L}：${rs.seal.text}`;
    case 'catalog.unknown-part':
      return 'src/data/catalog：零件 ID 必須存在';
  }
}

export function validate(ctx: ValidationContext): ValidationIssue[] {
  const rs = typeof ctx.ruleSet === 'string' ? RULE_SETS[ctx.ruleSet] : ctx.ruleSet;
  const scene = ctx.scene;
  const zoneAt = ctx.zoneAt ?? ((p: Vec3Mm) => defaultZoneAt(scene, p));
  const tol = ctx.contactToleranceMm ?? 0.5;
  const issues: ValidationIssue[] = [];
  const evaluated = new Set<RuleKey>();

  const emit = (key: RuleKey, severity: Severity, message: string, uids: readonly string[], focus?: Vec3Mm, measured?: number): void => {
    const i: ValidationIssue = { ruleKey: key, severity, message, ruleRef: ruleRefText(key, rs), ruleSet: rs.id, entityUids: uids };
    if (focus) i.focusMm = { ...focus };
    if (measured !== undefined) i.measuredMm = Math.round(measured * 100) / 100;
    issues.push(i);
  };

  // ── 建模 ──
  const runs: RunInfo[] = [];
  const parts: PartInfo[] = [];
  ctx.entities.forEach((e, idx) => {
    if (e.type === 'run') {
      const spec = getConduit(e.size);
      runs.push({ run: e, idx, spec, trace: traceRun(e), r: spec.odMm / 2 });
    } else {
      evaluated.add('catalog.unknown-part');
      const spec = findPart(e.partId);
      if (!spec) emit('catalog.unknown-part', 'fail', `未知零件 ${e.partId}`, [e.uid], e.positionMm);
      else parts.push({ part: e, idx, spec });
    }
  });
  const runByUid = new Map(runs.map((r) => [r.run.uid, r]));
  const partsOf = (kinds: readonly PartKind[]) => parts.filter((p) => kinds.includes(p.spec.kind));

  // 管上零件 → 管路（attachedTo 優先，否則中心線距 ≤ OD 的最近管）
  for (const p of partsOf([...INLINE_KINDS, ...CLAMP_KINDS])) {
    let best: { ri: RunInfo; d: number; s: number } | null = null;
    const attached = p.part.attachedTo !== undefined ? runByUid.get(p.part.attachedTo) : undefined;
    for (const ri of attached ? [attached] : runs) {
      const proj = projectOntoPolyline(p.part.positionMm, ri.trace.points);
      if ((attached || proj.distance <= ri.spec.odMm) && (!best || proj.distance < best.d)) best = { ri, d: proj.distance, s: proj.s };
    }
    if (best) {
      p.run = best.ri;
      p.s = best.s;
    }
  }
  const onRun = (ri: RunInfo, kinds: readonly PartKind[]) => parts.filter((p) => p.run === ri && kinds.includes(p.spec.kind));

  // 管端
  const boxes = partsOf(BOX_KINDS);
  const ends: EndInfo[] = [];
  for (const ri of runs) {
    for (const which of ['start', 'end'] as const) {
      const p = which === 'start' ? ri.run.startMm : ri.trace.endMm;
      const e: EndInfo = { run: ri, which, p, s: which === 'start' ? 0 : ri.trace.lengthMm };
      const ref = which === 'start' ? ri.run.startPortRef : ri.run.endPortRef;
      if (ref !== undefined) e.portRef = ref;
      const box = boxes.find((b) => dist(b.part.positionMm, p) <= partHalfExtentMm(b.spec) + ri.spec.odMm);
      if (box) e.box = box;
      ends.push(e);
    }
  }
  const isBoxEnd = (e: EndInfo) => e.box !== undefined || e.portRef !== undefined;

  // ── 1. 彎管 ──
  for (const ri of runs) {
    const { run, spec } = ri;
    const uid = [run.uid];
    evaluated.add('bend.cumulative');
    const total = cumulativeBendDeg(run.segments);
    const focus = ri.trace.bends[0]?.midMm ?? run.startMm;
    if (total > rs.cumulativeBend.failAboveDeg) emit('bend.cumulative', 'fail', `累計彎角 ${total}° 超過 ${rs.cumulativeBend.failAboveDeg}°，須增設拉線盒`, uid, focus, total);
    else if (total > rs.cumulativeBend.warnAboveDeg) emit('bend.cumulative', 'warn', `累計彎角 ${total}° 超過 ${rs.cumulativeBend.warnAboveDeg}°（實務警告）`, uid, focus, total);

    // 合併連續同向彎（中間無直段）
    const merged: { angle: number; segIdx: number }[] = [];
    let prev: { angle: number; segIdx: number; toward: Vec3Mm | null } | null = null;
    run.segments.forEach((seg, i) => {
      if (seg.kind === 'straight') {
        if (seg.lengthMm > 0) prev = null;
        return;
      }
      const angle = seg.kind === 'bend' ? Math.abs(seg.angleDeg) : 90;
      if (prev && prev.toward && sameDirection(prev.toward, seg.towardDir)) {
        prev.angle += angle;
        merged[merged.length - 1]!.angle = prev.angle;
      } else {
        prev = { angle, segIdx: i, toward: { ...seg.towardDir } };
        merged.push({ angle, segIdx: i });
      }
    });
    const bendFocus = (segIdx: number) => ri.trace.bends.find((b) => b.segmentIndex === segIdx)?.midMm ?? run.startMm;

    for (const m of merged) {
      evaluated.add('bend.acute');
      const inner = 180 - m.angle;
      if (inner < rs.minInnerAngleDeg) emit('bend.acute', 'fail', `彎角 ${m.angle}°（內角 ${inner}°）為銳角彎`, uid, bendFocus(m.segIdx), m.angle);
    }

    run.segments.forEach((seg, i) => {
      if (seg.kind === 'bend') {
        if (spec.system === 'EMT') {
          evaluated.add('bend.emt-field-bend');
          emit('bend.emt-field-bend', 'fail', `${spec.id} 為 EMT，不得現場彎管`, uid, bendFocus(i), Math.abs(seg.angleDeg));
          return;
        }
        evaluated.add('bend.radius-shoe');
        const shoe = getShoeForSize(spec.id);
        if (Math.abs(seg.radiusMm - shoe.centerRadiusMm) > rs.bendRadius.toleranceMm || seg.shoeId !== shoe.id) {
          emit('bend.radius-shoe', 'fail', `${spec.id} 彎曲半徑 R${seg.radiusMm}（${seg.shoeId}）≠ ${shoe.id} R${shoe.centerRadiusMm}`, uid, bendFocus(i), seg.radiusMm);
        }
        evaluated.add('bend.push-angle');
        const push = validatePushAngle(spec.id, Math.abs(seg.angleDeg));
        if (push.severity === 'warn') emit('bend.push-angle', 'warn', push.message, uid, bendFocus(i), Math.abs(seg.angleDeg));
      } else if (seg.kind === 'factory-bend') {
        const fb = factoryBendGeometry(seg.partId).part;
        evaluated.add('fitting.system-mix');
        evaluated.add('fitting.size-mismatch');
        if (!fb.systems.includes(spec.system)) emit('fitting.system-mix', 'fail', `${fb.model}（${fb.systems.join('/')}）不可用於 ${spec.system} 管`, uid, bendFocus(i));
        else if (!fb.sizes.includes(spec.id)) emit('fitting.size-mismatch', 'fail', `${fb.model} 不適用 ${spec.id}`, uid, bendFocus(i));
      }
    });
  }

  // ── 2. 區域 ──
  for (const ri of runs) {
    if (ri.spec.system !== 'EMT') continue;
    evaluated.add('zone.emt-in-ex');
    const ex = densify(ri.trace.points, SAMPLE_STEP_MM).find((p) => zoneAt(p) === 'EX');
    if (ex) emit('zone.emt-in-ex', 'fail', `防爆區使用 EMT ${ri.spec.id}`, [ri.run.uid], ex);
  }
  if (scene) {
    evaluated.add('zone.open-rack-in-ex');
    if (scene.cableRack && scene.zone === 'EX') {
      const r = scene.cableRack;
      emit('zone.open-rack-in-ex', 'fail', '防爆場景設有開放式線槽', [], { x: (r.xFromMm + r.xToMm) / 2, y: r.bottomYMm, z: r.zFromMm });
    }
  }
  for (const p of parts) {
    if (zoneAt(p.part.positionMm) !== 'EX') continue;
    if (p.spec.kind === 'cable-rack') {
      evaluated.add('zone.open-rack-in-ex');
      emit('zone.open-rack-in-ex', 'fail', `防爆區放置開放式線槽 ${p.spec.model}`, [p.part.uid], p.part.positionMm);
    } else {
      evaluated.add('zone.nx-part-in-ex');
      if (!p.spec.zones.includes('EX')) emit('zone.nx-part-in-ex', 'fail', `${p.spec.model} 不可用於防爆區`, [p.part.uid], p.part.positionMm);
    }
  }

  // ── 3. 配件混接／管夾外徑 ──
  for (const p of parts) {
    if (!p.run) continue;
    const ri = p.run;
    const uids = [p.part.uid, ri.run.uid];
    const isClamp = CLAMP_KINDS.includes(p.spec.kind);
    evaluated.add('fitting.system-mix');
    if (!p.spec.systems.includes(ri.spec.system)) {
      emit('fitting.system-mix', 'fail', `${p.spec.model}（${p.spec.systems.join('/')}）混接於 ${ri.spec.system} ${ri.spec.id}`, uids, p.part.positionMm);
      continue;
    }
    const key: RuleKey = isClamp ? 'clamp.od-mismatch' : 'fitting.size-mismatch';
    evaluated.add(key);
    if (!p.spec.sizes.includes(ri.spec.id)) {
      emit(key, 'fail', `${p.spec.model}（${p.spec.sizes.join('/')}）與 ${ri.spec.id}（OD ${ri.spec.odMm}）不符`, uids, p.part.positionMm, ri.spec.odMm);
    }
  }

  // ── 4. 碰撞與淨空 ──
  const tubeOf = (ri: RunInfo) => ({ kind: 'tube' as const, points: ri.trace.points, radiusMm: ri.r });
  const hardSolids: CollisionSolid[] = [...(ctx.solids ?? []), ...(scene?.obstacles ?? []).map(obstacleSolid)];
  for (const ri of runs) {
    const tube = tubeOf(ri);
    const owners = [ri.run.startPortRef, ri.run.endPortRef].filter((x): x is string => !!x).map((r) => r.split('/')[0]!);
    evaluated.add('collision.hard');
    for (const s of hardSolids) {
      if (s.ownerUid !== undefined && (owners.includes(s.ownerUid) || s.ownerUid === ri.run.uid)) continue;
      const d = shapeDistance(tube, s.shape);
      if (d.distanceMm < -tol) emit('collision.hard', 'fail', `與 ${s.label ?? s.id} 實體穿透 ${(-d.distanceMm).toFixed(1)} mm`, [ri.run.uid], d.pointMm, -d.distanceMm);
    }
    for (const other of runs) {
      if (other.idx <= ri.idx) continue;
      const touching = [ri.run.startMm, ri.trace.endMm].some((a) => [other.run.startMm, other.trace.endMm].some((b) => dist(a, b) <= ri.spec.odMm));
      if (touching) continue;
      const d = shapeDistance(tube, tubeOf(other));
      if (d.distanceMm < -tol) emit('collision.hard', 'fail', `管路互相穿透 ${(-d.distanceMm).toFixed(1)} mm`, [ri.run.uid, other.run.uid], d.pointMm, -d.distanceMm);
    }
    for (const pipe of scene?.obstacles ?? []) {
      const c = checkKeepout(tube, pipe, rs);
      if (!c) continue;
      evaluated.add('clearance.chemical');
      if (!c.ok) emit('clearance.chemical', 'fail', `距 ${c.label} 表面 ${c.distanceMm.toFixed(1)} mm < ${c.requiredMm} mm`, [ri.run.uid], c.pointMm, c.distanceMm);
    }
    for (const v of ctx.clearanceVolumes ?? []) {
      const key: RuleKey = v.kind === 'door-swing' ? 'clearance.door-swing' : 'clearance.service-box';
      evaluated.add(key);
      const c = checkClearanceVolume(tube, v, tol);
      if (!c.ok) emit(key, 'fail', `侵入 ${c.label} ${(-c.distanceMm).toFixed(1)} mm`, [ri.run.uid], c.pointMm, -c.distanceMm);
    }
  }

  // ── 5. 電上化下 ──
  const chem = (scene?.obstacles ?? []).filter((o) => o.paletteKey === 'chemical');
  if (chem.length > 0) {
    for (const ri of runs) {
      evaluated.add('layout.dry-above-wet');
      const pts = ri.trace.points;
      let hit: { p: Vec3Mm; gap: number; id: string } | null = null;
      for (let i = 1; i < pts.length && !hit; i++) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        const l = dist(a, b);
        if (l < 1e-9 || Math.abs(norm(sub(b, a)).y) > Math.sin(Math.PI / 18)) continue; // 水平段（傾角 < 10°）
        const n = Math.max(1, Math.ceil(l / SAMPLE_STEP_MM));
        for (let k = 0; k <= n && !hit; k++) {
          const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
          for (const o of chem) {
            const inX = p.x >= Math.min(o.xFromMm, o.xToMm) && p.x <= Math.max(o.xFromMm, o.xToMm);
            if (inX && Math.abs(p.z - o.centerZMm) <= o.odMm / 2 + ri.r && p.y < o.centerYMm) {
              hit = { p, gap: o.centerYMm - o.odMm / 2 - (p.y + ri.r), id: o.id };
              break;
            }
          }
        }
      }
      if (hit) emit('layout.dry-above-wet', 'fail', `水平段位於化學管 ${hit.id} 正下方`, [ri.run.uid], hit.p, hit.gap);
    }
  }

  // ── 6. 開放藥液槽上方低空跨線（低於最低管架層者判 fail） ──
  if (ctx.openTanks && ctx.openTanks.length > 0) {
    const lowestTier = Math.min(Infinity, ...(scene?.tiers ?? []).map((t) => t.trapezeTopYMm));
    for (const ri of runs) {
      evaluated.add('layout.open-tank-crossing');
      for (const t of ctx.openTanks) {
        const p = densify(ri.trace.points, SAMPLE_STEP_MM).find(
          (q) =>
            q.x >= t.aabb.min.x - ri.r && q.x <= t.aabb.max.x + ri.r && q.z >= t.aabb.min.z - ri.r && q.z <= t.aabb.max.z + ri.r && q.y > t.aabb.max.y && q.y < lowestTier,
        );
        if (p) {
          emit('layout.open-tank-crossing', 'fail', `於開放槽 ${t.id} 正上方低空跨線`, [ri.run.uid], p, p.y - t.aabb.max.y);
          break;
        }
      }
    }
  }

  // ── 7. 支持點間距 ──
  for (const ri of runs) {
    const sups = onRun(ri, CLAMP_KINDS).map((p) => p.s!).sort((a, b) => a - b);
    const L = ri.trace.lengthMm;
    const [startEnd, endEnd] = ends.filter((e) => e.run === ri);
    const uid = [ri.run.uid];
    const at = (s: number) => pointAtArcLength(ri.trace.points, s);
    evaluated.add('support.near-box');
    evaluated.add('support.span');
    if (sups.length === 0) {
      const boxEnd = isBoxEnd(startEnd!) || isBoxEnd(endEnd!);
      if (boxEnd && L > rs.support.nearBoxMaxMm) emit('support.near-box', 'fail', `管長 ${L.toFixed(0)} mm 無任何固定點`, uid, at(L / 2), L);
      else if (L > rs.support.spanMaxMm) emit('support.span', 'fail', `管長 ${L.toFixed(0)} mm 無任何固定點`, uid, at(L / 2), L);
      continue;
    }
    if (isBoxEnd(startEnd!) && sups[0]! > rs.support.nearBoxMaxMm) emit('support.near-box', 'fail', `起點箱體至第一固定點 ${sups[0]!.toFixed(0)} mm`, uid, at(sups[0]! / 2), sups[0]!);
    const lastGap = L - sups[sups.length - 1]!;
    if (isBoxEnd(endEnd!) && lastGap > rs.support.nearBoxMaxMm) emit('support.near-box', 'fail', `終點箱體至最後固定點 ${lastGap.toFixed(0)} mm`, uid, at(L - lastGap / 2), lastGap);
    for (let i = 1; i < sups.length; i++) {
      const gap = sups[i]! - sups[i - 1]!;
      if (gap > rs.support.spanMaxMm) emit('support.span', 'fail', `固定點間距 ${gap.toFixed(0)} mm`, uid, at((sups[i]! + sups[i - 1]!) / 2), gap);
    }
  }

  // ── 8. 安裝順序 DAG ──
  const structs = partsOf(STRUCT_KINDS);
  for (const c of partsOf(['channel-clamp'])) {
    evaluated.add('order.support-before-conduit');
    const attached = structs.find((s) => s.part.uid === c.part.attachedTo);
    const st =
      attached ??
      structs.reduce<PartInfo | undefined>((b, s) => (!b || dist(s.part.positionMm, c.part.positionMm) < dist(b.part.positionMm, c.part.positionMm) ? s : b), undefined);
    const uids = [c.part.uid, ...(c.run ? [c.run.run.uid] : [])];
    if (!st) emit('order.support-before-conduit', 'fail', `管夾 ${c.spec.model} 沒有支撐結構（C 型鋼／吊架）`, uids, c.part.positionMm);
    else if (st.idx > c.idx || (c.run && st.idx > c.run.idx)) {
      emit('order.support-before-conduit', 'fail', `${st.spec.model} 於管夾／電管之後才安裝`, [st.part.uid, ...uids], st.part.positionMm);
    }
  }
  for (const e of ends) {
    if (!e.box || e.box.spec.kind !== 'ex-junction-box' || e.run.spec.system !== 'RSG') continue;
    evaluated.add('order.ex-box-seal-rsg');
    const seal = onRun(e.run, ['seal-fitting']).reduce<PartInfo | undefined>((b, p) => (!b || Math.abs(p.s! - e.s) < Math.abs(b.s! - e.s) ? p : b), undefined);
    const box = e.box;
    if (box.idx > e.run.idx || (seal && (box.idx > seal.idx || seal.idx > e.run.idx))) {
      emit('order.ex-box-seal-rsg', 'fail', '防爆進線順序須為 防爆盒 → 密封接頭 → RSG 管', [box.part.uid, ...(seal ? [seal.part.uid] : []), e.run.run.uid], e.p);
    }
  }

  // ── 9. QR 線槽扣件 ──
  for (const b of partsOf(['rack-conduit-bracket'])) {
    if (!b.part.rackClampSide) continue;
    evaluated.add('rack.bracket-side');
    const ok = b.part.rackClampSide === 'bottom' ? b.spec.model === 'K10L' : b.spec.model !== 'K10L';
    if (!ok) emit('rack.bracket-side', 'fail', `${b.spec.model} 不可用於線槽${b.part.rackClampSide === 'top' ? '上' : '下'}緣`, [b.part.uid], b.part.positionMm);
  }
  if (scene?.cableRack) {
    const rack = scene.cableRack;
    const clips = partsOf(['pipe-rack-clip']);
    const brackets = partsOf(['rack-conduit-bracket']);
    for (const ri of runs) {
      if (ri.spec.system !== 'EMT') continue;
      const tops = autoRackClamp({ points: ri.trace.points, size: ri.spec.id }, rack, 'top');
      if (tops.length === 0) continue;
      evaluated.add('rack.clamp-missing');
      const bottoms = autoRackClamp({ points: ri.trace.points, size: ri.spec.id }, rack, 'bottom');
      tops.forEach((t, i) => {
        const reach = RACK_SNAP_ZONE_MM + ri.spec.odMm;
        const hasClip = clips.some((c) => dist(c.part.positionMm, t.contactMm) <= reach);
        const expected = [t.bracket.positionMm, bottoms[i]!.bracket.positionMm];
        const hasBracket = brackets.some((b) => expected.some((q) => dist(b.part.positionMm, q) <= reach));
        if (!hasClip || !hasBracket) {
          emit('rack.clamp-missing', 'fail', `EMT 接至 QR 線槽處缺少${hasBracket ? '' : '支持金具'}${!hasBracket && !hasClip ? '與' : ''}${hasClip ? '' : 'パイラッククリップ'}`, [ri.run.uid], t.contactMm);
        }
      });
    }
  }

  // ── 10. 管端保護 ──
  for (const e of ends) {
    evaluated.add('fitting.end-bushing');
    const kinds = END_KINDS[e.run.spec.system];
    const ok =
      (e.box?.spec.kind === 'ex-junction-box' && e.run.spec.system === 'RSG') ||
      parts.some((p) => kinds.includes(p.spec.kind) && dist(p.part.positionMm, e.p) <= partHalfExtentMm(p.spec) + e.run.spec.odMm);
    if (!ok) emit('fitting.end-bushing', 'fail', `${e.run.spec.id} 管${e.which === 'start' ? '起' : '終'}點缺少護口／接頭`, [e.run.run.uid], e.p);
  }

  // ── 11. 密封接頭 ──
  const wall = scene?.boundaryWall;
  if (wall && rs.seal.boundaryRequired) {
    const xm = wall.xMm - wall.thicknessMm / 2;
    for (const ri of runs) {
      const pts = ri.trace.points;
      let acc = 0;
      const crossings: { s: number; p: Vec3Mm }[] = [];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        const l = dist(a, b);
        if ((a.x - xm) * (b.x - xm) < 0 || (b.x === xm && i < pts.length - 1)) {
          const t = (xm - a.x) / (b.x - a.x);
          crossings.push({ s: acc + t * l, p: { x: xm, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t } });
        }
        acc += l;
      }
      if (crossings.length === 0) continue;
      evaluated.add('seal.boundary');
      const seals = onRun(ri, ['seal-fitting']);
      const others = onRun(ri, INLINE_KINDS.filter((k) => k !== 'seal-fitting'))
        .map((p) => ({ s: p.s!, uid: p.part.uid }))
        .concat(
          ri.trace.bends
            .filter((b) => ri.run.segments[b.segmentIndex]!.kind === 'factory-bend')
            .map((b) => ({ s: projectOntoPolyline(b.midMm, pts).s, uid: ri.run.uid })),
        );
      for (const c of crossings) {
        const seal = seals.reduce<PartInfo | undefined>((b, p) => (!b || Math.abs(p.s! - c.s) < Math.abs(b.s! - c.s) ? p : b), undefined);
        if (!seal) {
          emit('seal.boundary', 'fail', '穿越防爆區界未裝密封接頭', [ri.run.uid], c.p);
          continue;
        }
        const gap = Math.abs(seal.s! - c.s);
        if (gap > rs.seal.boundaryMaxMm) {
          emit('seal.boundary', 'fail', `區界密封接頭距牆 ${gap.toFixed(0)} mm > ${rs.seal.boundaryMaxMm} mm`, [ri.run.uid, seal.part.uid], c.p, gap);
          continue;
        }
        evaluated.add('seal.boundary-fitting-between');
        const lo = Math.min(seal.s!, c.s);
        const hi = Math.max(seal.s!, c.s);
        const between = others.filter((o) => o.s > lo + 1e-6 && o.s < hi - 1e-6);
        if (between.length > 0) {
          emit('seal.boundary-fitting-between', 'fail', '區界密封接頭與牆之間有其他接頭', [seal.part.uid, ...between.map((b) => b.uid)], c.p, hi - lo);
        }
      }
    }
  }
  for (const e of ends) {
    const exBox = e.box?.spec.kind === 'ex-junction-box' || (e.portRef !== undefined && !e.box);
    if (!exBox || zoneAt(e.p) !== 'EX') continue;
    evaluated.add('seal.junction-box');
    const key = e.box?.part.uid ?? e.portRef!;
    const prot = ctx.boxProtection?.[key] ?? 'XP';
    const max = prot !== 'XP' && rs.seal.exdEntryMaxMm !== undefined ? rs.seal.exdEntryMaxMm : rs.seal.junctionBoxMaxMm;
    const dists = onRun(e.run, ['seal-fitting']).map((p) => Math.abs(p.s! - e.s));
    const d = Math.min(Infinity, ...dists);
    if (d > max) {
      emit('seal.junction-box', 'fail', dists.length === 0 ? '防爆箱進線未裝密封接頭' : `密封接頭距箱體 ${d.toFixed(0)} mm > ${max} mm`, [e.run.run.uid, ...(e.box ? [e.box.part.uid] : [])], e.p, dists.length ? d : undefined);
    }
  }

  // ── pass 摘要 ──
  if (ctx.includePass ?? true) {
    for (const key of RULE_KEYS) {
      if (evaluated.has(key) && !issues.some((i) => i.ruleKey === key)) emit(key, 'pass', '通過', []);
    }
  }
  return issues;
}

