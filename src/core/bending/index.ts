/**
 * T3-1 參數化彎管數學引擎（純 TS）。
 *
 * Gate 1 決議：
 * - RSG 只在 CACTUS BS-G 鞋模上彎，中心半徑＝鞋模 R（getShoeForSize）；6×ID 規則已刪除（R6）。
 * - EMT 永不現場彎管；方向變化一律用 Panasonic DS03 90° 成品彎頭（決議 1／R3），
 *   EMT 偏移＝兩個 DS03＋カップリング，最小偏移 2×(R＋L2)（R2）。
 * - Gain／Deduct 為幾何計算值（決議 3），UI 須標示「計算值」。
 * 所有尺寸皆取自 src/data/catalog；本檔不硬編碼任何 mm 門檻。
 */
import { PARTS, getConduit, getPart, getShoeForSize } from '../../data/catalog';
import type {
  Bend90Result,
  ConduitRun,
  ConduitSizeId,
  Deg,
  Dir3,
  EmtFactoryOffsetResult,
  Mm,
  OffsetInput,
  OffsetResult,
  PartSpec,
  RunSegment,
  SaddleInput,
  SaddleResult,
  Severity,
  Vec3Mm,
} from '../../types';
import { add, deg2rad, dot, norm, scale, sub } from './vec';

export * from './vec';

/** 彎弧取樣段數（CLAUDE.md §2：彎弧 6–8 段） */
export const ARC_SEGMENTS_MIN = 6;
export const ARC_SEGMENTS_MAX = 8;

function assertFinitePositive(v: number, name: string, allowZero = false): void {
  if (!Number.isFinite(v) || v < 0 || (!allowZero && v === 0)) {
    throw new RangeError(`${name} must be a ${allowZero ? 'non-negative' : 'positive'} finite number (got ${v})`);
  }
}

function assertAngle(angleDeg: Deg, name = 'angleDeg'): void {
  if (!Number.isFinite(angleDeg) || angleDeg <= 0 || angleDeg > 90) {
    throw new RangeError(`${name} must be in (0, 90] degrees (got ${angleDeg})`);
  }
}

/** EMT 尺寸對應的 DS03 成品彎頭（Gate 1 R3） */
export function getEmtFactoryBend(size: ConduitSizeId): PartSpec {
  const part = PARTS.find((p) => p.kind === 'emt-normal-bend' && p.sizes.includes(size));
  if (!part) throw new Error(`No EMT factory bend (DS03) for size ${size}`);
  return part;
}

/** 成品彎頭（DS03 或 DF13）的幾何：中心半徑 R 與兩端直腳 L2 */
export function factoryBendGeometry(partId: string): { radiusMm: Mm; legMm: Mm; part: PartSpec } {
  const part = getPart(partId);
  if (part.kind !== 'emt-normal-bend' && part.kind !== 'rsg-normal-bend') {
    throw new Error(`Part ${partId} (${part.kind}) is not a factory 90° bend`);
  }
  return { radiusMm: part.dims.centerRadiusMm!, legMm: part.dims.legLengthMm!, part };
}

/**
 * 90° 標準彎（計算值）。RSG：R＝BS-G 鞋模中心半徑；EMT：R＝DS03 成品彎頭中心半徑。
 * Gain＝2R − πR/2；內側半徑＝R − OD/2。
 */
export function computeBend90(size: ConduitSizeId): Bend90Result {
  const conduit = getConduit(size);
  const radiusMm =
    conduit.system === 'RSG' ? getShoeForSize(size).centerRadiusMm : getEmtFactoryBend(size).dims.centerRadiusMm!;
  const arcLengthMm = (Math.PI / 2) * radiusMm;
  return {
    radiusMm,
    arcLengthMm,
    gainMm: 2 * radiusMm - arcLengthMm,
    innerRadiusMm: radiusMm - conduit.odMm / 2,
    calculated: true,
  };
}

/** Offset S 彎：Travel＝O·cscθ；Shrink＝O·tan(θ/2)；累計 2θ（RSG 彎管練習用） */
export function computeOffset(input: OffsetInput): OffsetResult {
  assertFinitePositive(input.offsetMm, 'offsetMm');
  assertAngle(input.angleDeg);
  const th = deg2rad(input.angleDeg);
  return {
    travelMm: input.offsetMm / Math.sin(th),
    shrinkMm: input.offsetMm * Math.tan(th / 2),
    cumulativeDeg: 2 * input.angleDeg,
  };
}

/**
 * 3 點／4 點 Saddle（中心線尖角模型；彎點＝畫線位置）。
 * - 3 點：中心彎 θc、兩側各 θc/2；彎點距 d＝rise / sin(θc/2)；縮短量 2·rise·tan(θc/4)；累計 2θc。
 * - 4 點：兩組 θ offset；d＝rise / sinθ；頂部直段 W＝障礙外徑＋2×淨空（跨越障礙全寬，假設）；
 *   縮短量 2·rise·tan(θ/2)；累計 4θ。
 * 角度符號：正＝朝障礙側（上升），負＝回彎。
 */
export function computeSaddle(input: SaddleInput): SaddleResult {
  assertFinitePositive(input.obstacleOdMm, 'obstacleOdMm');
  assertFinitePositive(input.clearanceMm, 'clearanceMm', true);
  assertAngle(input.angleDeg);
  const riseMm = input.obstacleOdMm + input.clearanceMm;
  const th = deg2rad(input.angleDeg);
  if (input.points === 3) {
    const half = th / 2;
    const d = riseMm / Math.sin(half);
    return {
      riseMm,
      markPositionsMm: [0, d, 2 * d],
      bendAnglesDeg: [input.angleDeg / 2, -input.angleDeg, input.angleDeg / 2],
      shrinkMm: 2 * riseMm * Math.tan(th / 4),
      cumulativeDeg: 2 * input.angleDeg,
    };
  }
  if (input.points !== 4) throw new RangeError(`Saddle points must be 3 or 4 (got ${String(input.points)})`);
  const d = riseMm / Math.sin(th);
  const w = input.obstacleOdMm + 2 * input.clearanceMm;
  return {
    riseMm,
    markPositionsMm: [0, d, d + w, 2 * d + w],
    bendAnglesDeg: [input.angleDeg, -input.angleDeg, -input.angleDeg, input.angleDeg],
    shrinkMm: 2 * riseMm * Math.tan(th / 2),
    cumulativeDeg: 4 * input.angleDeg,
  };
}

/**
 * 將 Saddle 畫線結果展開為 2D 尖角中心線（u＝沿原管軸、v＝抬升量）。
 * 首點 (0,0)，末點 v＝0，最高點 v＝rise；供 UI 預覽與座標誤差驗證。
 */
export function saddleProfile(result: SaddleResult): { u: Mm; v: Mm }[] {
  const pts = [{ u: 0, v: 0 }];
  let heading = 0;
  const marks = result.markPositionsMm;
  for (let i = 0; i < marks.length; i++) {
    heading += deg2rad(result.bendAnglesDeg[i]!);
    if (i + 1 < marks.length) {
      const l = marks[i + 1]! - marks[i]!;
      const prev = pts[pts.length - 1]!;
      pts.push({ u: prev.u + l * Math.cos(heading), v: prev.v + l * Math.sin(heading) });
    }
  }
  return pts;
}

/** EMT Z 形偏移：兩個 DS03＋カップリング；最小偏移 2×(R＋L2)（計算值） */
export function computeEmtFactoryOffset(size: ConduitSizeId): EmtFactoryOffsetResult {
  if (getConduit(size).system !== 'EMT') throw new Error(`${size} is not EMT; use computeOffset for RSG`);
  const { radiusMm, legMm } = factoryBendGeometry(getEmtFactoryBend(size).id);
  return { minOffsetMm: 2 * (radiusMm + legMm), cumulativeDeg: 180 };
}

/** 段落累計彎角（現場彎取 |angle|，成品彎頭 90°） */
export function cumulativeBendDeg(segments: readonly RunSegment[]): Deg {
  let sum = 0;
  for (const s of segments) {
    if (s.kind === 'bend') sum += Math.abs(s.angleDeg);
    else if (s.kind === 'factory-bend') sum += 90;
  }
  return sum;
}

export interface PushAngleCheck {
  severity: Severity;
  maxAnglePerPushDeg: Deg;
  /** 需要的推壓次數 */
  pushes: number;
  message: string;
}

/** 單次推壓角度檢核：> 鞋模 maxAnglePerPushDeg → warn（分段推壓）；EMT → fail（不現場彎管） */
export function validatePushAngle(size: ConduitSizeId, angleDeg: Deg): PushAngleCheck {
  if (!Number.isFinite(angleDeg) || angleDeg <= 0) throw new RangeError(`angleDeg must be positive (got ${angleDeg})`);
  if (getConduit(size).system === 'EMT') {
    return { severity: 'fail', maxAnglePerPushDeg: 0, pushes: 0, message: `${size}：EMT 不現場彎管，請改用 DS03 成品彎頭` };
  }
  const shoe = getShoeForSize(size);
  const max = shoe.maxAnglePerPushDeg;
  const pushes = Math.ceil(angleDeg / max - 1e-9);
  if (angleDeg > max) {
    return {
      severity: 'warn',
      maxAnglePerPushDeg: max,
      pushes,
      message: `${shoe.id} 單次推壓上限 ${max}°，${angleDeg}° 需分 ${pushes} 次推壓`,
    };
  }
  return { severity: 'pass', maxAnglePerPushDeg: max, pushes, message: `${shoe.id} 一次推壓完成 ${angleDeg}°` };
}

// ───────────────────────── 管路中心線取樣 ─────────────────────────

export interface SampleOptions {
  /** 每個彎弧分段數，限制在 6–8（預設 8） */
  arcSegments?: number;
}

export interface TracedBend {
  segmentIndex: number;
  angleDeg: Deg;
  radiusMm: Mm;
  /** 彎弧中點（飛鏡用） */
  midMm: Vec3Mm;
  /** 彎弧圓心 */
  centreMm: Vec3Mm;
}

export interface TracedRun {
  /** 中心線點（mm），相鄰重複點已去除 */
  points: Vec3Mm[];
  endMm: Vec3Mm;
  endDir: Dir3;
  lengthMm: Mm;
  bends: TracedBend[];
}

function perpendicularToward(dir: Dir3, toward: Dir3): Dir3 {
  const t = sub(toward, scale(dir, dot(toward, dir)));
  try {
    return norm(t);
  } catch {
    throw new RangeError('towardDir must not be parallel to the current run direction');
  }
}

/** 完整追蹤管路（中心線點、終點、終點方向、彎弧資訊） */
export function traceRun(run: ConduitRun, opts: SampleOptions = {}): TracedRun {
  const nArc = Math.round(Math.min(ARC_SEGMENTS_MAX, Math.max(ARC_SEGMENTS_MIN, opts.arcSegments ?? ARC_SEGMENTS_MAX)));
  let p: Vec3Mm = { ...run.startMm };
  let d: Dir3 = norm(run.startDir);
  const points: Vec3Mm[] = [{ ...p }];
  const bends: TracedBend[] = [];
  let length = 0;

  const push = (q: Vec3Mm): void => {
    const last = points[points.length - 1]!;
    if (Math.hypot(q.x - last.x, q.y - last.y, q.z - last.z) > 1e-9) points.push(q);
  };
  const straight = (l: Mm): void => {
    if (!Number.isFinite(l) || l < 0) throw new RangeError(`Straight length must be ≥ 0 (got ${l})`);
    p = add(p, scale(d, l));
    length += l;
    push(p);
  };
  const arc = (segmentIndex: number, angleDeg: Deg, r: Mm, toward: Dir3): void => {
    if (!Number.isFinite(angleDeg) || angleDeg <= 0 || angleDeg >= 180) {
      throw new RangeError(`Bend angle must be in (0, 180) degrees (got ${angleDeg})`);
    }
    assertFinitePositive(r, 'radiusMm');
    const t = perpendicularToward(d, toward);
    const th = deg2rad(angleDeg);
    const start = p;
    const centre = add(start, scale(t, r));
    const at = (phi: number): Vec3Mm => add(start, add(scale(t, r * (1 - Math.cos(phi))), scale(d, r * Math.sin(phi))));
    for (let i = 1; i <= nArc; i++) push(at((th * i) / nArc));
    bends.push({ segmentIndex, angleDeg, radiusMm: r, midMm: at(th / 2), centreMm: centre });
    p = at(th);
    d = norm(add(scale(d, Math.cos(th)), scale(t, Math.sin(th))));
    length += r * th;
  };

  run.segments.forEach((seg, i) => {
    if (seg.kind === 'straight') straight(seg.lengthMm);
    else if (seg.kind === 'bend') arc(i, Math.abs(seg.angleDeg), seg.radiusMm, seg.towardDir);
    else {
      const g = factoryBendGeometry(seg.partId);
      straight(g.legMm);
      arc(i, 90, g.radiusMm, seg.towardDir);
      straight(g.legMm);
    }
  });

  return { points, endMm: p, endDir: d, lengthMm: length, bends };
}

/** 管路中心線取樣點（mm；每個彎弧 6–8 段），供幾何與碰撞使用 */
export function sampleRunPath(run: ConduitRun, opts?: SampleOptions): Vec3Mm[] {
  return traceRun(run, opts).points;
}

/** 兩方向是否共線（供 validator 合併連續同向彎） */
export function sameDirection(a: Dir3, b: Dir3, tol = 1e-6): boolean {
  return dot(norm(a), norm(b)) > 1 - tol;
}
