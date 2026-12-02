/**
 * [3D BIM Dev] T5-1 場景互動層：
 * - EntitiesLayer：玩家實體以「每材質一個合併 Mesh」繪製（draw calls 與實體數無關），點選以三角形範圍回查 uid。
 * - GhostLayer：教學模式鬼影（青藍 30%＋輪廓），隨 H（showClearance）開關。
 * - PlacementController：placingPartId 時顯示預覽；工作平面＋鎖軸定位，教學模式 150mm 內吸附鬼影；左鍵放置。
 * - IssueMarkers：進行中管路的即時碰撞／淨空回饋（不寫入 store），以及提交後的 fail／warn 標記。
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useStore } from 'zustand';
import {
  DoubleSide,
  Line3,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  Plane,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { getPart } from '../data/catalog';
import { getLevel } from '../data/levels';
import { PALETTE } from '../data/palette';
import {
  batchEntities,
  buildPlacedPartGeometry,
  getLineMaterial,
  getMaterial,
  mergeAll,
  OUTLINE_COLOR,
  placedPartMatrix,
  s,
  uidAtFace,
  type EntityBatches,
} from '../core/geometry';
import { sessionStore } from '../store';
import { ghostEntities, newUid, runLevelValidation, snapToGhost } from '../store/levelRuntime';
import { useSession } from '../store/useSession';
import type { PlacedPart, ValidationIssue, Vec3Mm } from '../types';
import { DashedLines, PartMesh } from './PartMesh';
import { placementStore } from './placementState';

const GHOST = PALETTE.ghost;
const ghostMat = new MeshLambertMaterial({ color: GHOST.color, transparent: true, opacity: GHOST.opacity, depthWrite: false, side: DoubleSide });
const previewMat = new MeshLambertMaterial({ color: GHOST.color, transparent: true, opacity: 0.55, depthWrite: false, side: DoubleSide });
const highlightRunMat = new MeshLambertMaterial({ color: GHOST.color });

const labelBase: React.CSSProperties = {
  font: '600 11px/1.25 Inter, "Noto Sans TC", system-ui, sans-serif',
  background: 'rgba(255,255,255,0.92)',
  borderRadius: 4,
  padding: '2px 6px',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  fontVariantNumeric: 'tabular-nums',
};

function BatchView({
  data,
  onPick,
  runOverride,
  outline = OUTLINE_COLOR,
}: {
  data: EntityBatches;
  onPick?: (uid: string) => void;
  runOverride?: boolean;
  outline?: string;
}) {
  return (
    <>
      {data.batches.map((b, i) => (
        <mesh
          key={`${b.role}${b.color}${i}`}
          geometry={b.geometry}
          material={runOverride && (b.role === 'body' || b.role === 'thread') ? highlightRunMat : getMaterial(b.role, b.color)}
          onClick={
            onPick
              ? (e) => {
                  if (sessionStore.getState().placingPartId || e.faceIndex == null) return;
                  const uid = uidAtFace(b, e.faceIndex);
                  if (uid) {
                    e.stopPropagation();
                    onPick(uid);
                  }
                }
              : undefined
          }
        />
      ))}
      {data.edges.getAttribute('position').count > 0 && <lineSegments geometry={data.edges} material={getLineMaterial(outline)} />}
      {data.pendingEdges.getAttribute('position').count > 0 && <DashedLines geometry={data.pendingEdges} color={GHOST.color} />}
      {data.lines.getAttribute('position').count > 0 && <lineSegments geometry={data.lines} material={getLineMaterial(outline)} />}
    </>
  );
}

/** 玩家實體（含參考解答載入後的全部實體） */
export function EntitiesLayer() {
  const entities = useSession((st) => st.entities);
  const colorMode = useSession((st) => st.colorMode);
  const selection = useSession((st) => st.selection);
  const activeRun = useSession((st) => st.activeRunUid);
  const select = useSession((st) => st.select);
  const { base, hl } = useMemo(() => {
    const hot = new Set([selection, activeRun].filter((x): x is string => !!x));
    return {
      base: batchEntities(entities.filter((e) => !hot.has(e.uid)), colorMode),
      hl: batchEntities(entities.filter((e) => hot.has(e.uid)), colorMode),
    };
  }, [entities, colorMode, selection, activeRun]);
  return (
    <>
      <BatchView data={base} onPick={select} />
      {hl.batches.length > 0 && <BatchView data={hl} onPick={select} runOverride outline={GHOST.color} />}
    </>
  );
}

/** 教學模式鬼影：目前第一個未完成步驟的參考實體 */
export function GhostLayer() {
  const levelId = useSession((st) => st.levelId);
  const mode = useSession((st) => st.mode);
  const show = useSession((st) => st.showClearance);
  const entities = useSession((st) => st.entities);
  const data = useMemo(() => {
    if (!levelId || mode !== 'guided' || !show) return null;
    const ghosts = ghostEntities(getLevel(levelId), entities);
    if (!ghosts.length) return null;
    const b = batchEntities(ghosts, 'real');
    return { mesh: mergeAll(b.batches.map((x) => x.geometry)), edges: b.edges };
  }, [levelId, mode, show, entities]);
  if (!data) return null;
  return (
    <group renderOrder={5}>
      <mesh geometry={data.mesh} material={ghostMat} renderOrder={5} raycast={() => null} />
      <lineSegments geometry={data.edges} material={getLineMaterial(GHOST.color)} raycast={() => null} />
    </group>
  );
}

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
const PLANE_N = { XY: new Vector3(0, 0, 1), XZ: new Vector3(0, 1, 0), YZ: new Vector3(1, 0, 0) } as const;
const toMm = (v: Vector3): Vec3Mm => ({ x: Math.round(v.x / s(1)), y: Math.round(v.y / s(1)), z: Math.round(v.z / s(1)) });

/**
 * 放置控制：錨點＝游標下的實體表面點（鎖軸時凍結）；位置＝射線與「通過錨點的工作平面」交點，
 * 鎖軸時改取射線與「通過錨點的軸線」最近點。教學模式下 150mm 內吸附同品番鬼影（位置、角度、裁切長照抄）。
 */
export function PlacementController({ pickRoot }: { pickRoot: RefObject<Group | null> }) {
  const placing = useSession((st) => st.placingPartId);
  const levelId = useSession((st) => st.levelId);
  const mode = useSession((st) => st.mode);
  const rotY = useStore(placementStore, (st) => st.rotYDeg);
  const gl = useThree((st) => st.gl);
  const anchor = useRef<Vector3 | null>(null);
  const [preview, setPreview] = useState<{ part: PlacedPart; snapped: boolean } | null>(null);
  const previewRef = useRef(preview);
  previewRef.current = preview;

  useEffect(() => {
    if (!placing) {
      setPreview(null);
      anchor.current = null;
    }
  }, [placing]);

  useFrame(({ raycaster, pointer, camera }) => {
    if (!placing || !pickRoot.current) return;
    const st = sessionStore.getState();
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(pickRoot.current, true).find((h) => (h.object as Mesh).isMesh);
    const locked = st.axisLock !== 'none';
    if (hit && !locked) anchor.current = hit.point.clone();
    const a = anchor.current;
    if (!a) return;
    let p: Vector3;
    if (locked) {
      const axis = AXES[st.axisLock as 'x' | 'y' | 'z'];
      // 射線與軸線的最近點
      const far = raycaster.ray.at(1000, new Vector3());
      const line = new Line3(a.clone().sub(axis.clone().multiplyScalar(1000)), a.clone().add(axis.clone().multiplyScalar(1000)));
      const onRay = new Vector3();
      const onAxis = new Vector3();
      closestBetween(raycaster.ray.origin, far, line.start, line.end, onRay, onAxis);
      p = onAxis;
    } else {
      const plane = new Plane().setFromNormalAndCoplanarPoint(PLANE_N[st.workplane], a);
      p = raycaster.ray.intersectPlane(plane, new Vector3()) ?? a.clone();
    }
    const mm = toMm(p);
    const ghost = levelId && mode === 'guided' ? snapToGhost(getLevel(levelId), placing, mm, 150) : null;
    const next: { part: PlacedPart; snapped: boolean } =
      ghost && ghost.type === 'part'
        ? { part: { ...ghost, uid: '__preview' }, snapped: true }
        : { part: { type: 'part', uid: '__preview', partId: placing, positionMm: mm, rotationDeg: { x: 0, y: rotY, z: 0 } }, snapped: false };
    const cur = previewRef.current;
    if (!cur || JSON.stringify(cur.part) !== JSON.stringify(next.part)) setPreview(next);
  });

  // 左鍵（未拖曳）放置
  useEffect(() => {
    const el = gl.domElement;
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    };
    const onUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
      const pv = previewRef.current;
      const st = sessionStore.getState();
      if (!pv || !st.placingPartId) return;
      const { uid: _u, ...rest } = pv.part;
      st.addEntity({ ...rest, uid: newUid('part') });
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, [gl]);

  const geo = useMemo(() => {
    if (!preview) return null;
    try {
      return buildPlacedPartGeometry(getPart(preview.part.partId), preview.part.lengthMm);
    } catch {
      return null;
    }
  }, [preview?.part.partId, preview?.part.lengthMm]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!preview || !geo) return null;
  const m = placedPartMatrix(preview.part);
  return (
    <group matrixAutoUpdate={false} matrix={m} raycast={() => null}>
      <PartMesh part={geo} system="ANY" colorMode="real" materialOverride={previewMat} outlineColor={preview.snapped ? GHOST.color : OUTLINE_COLOR} />
    </group>
  );
}

/** 兩線段 (p1,q1)、(p2,q2) 最近點（Ericson, RTCD §5.1.9） */
function closestBetween(p1: Vector3, q1: Vector3, p2: Vector3, q2: Vector3, c1: Vector3, c2: Vector3) {
  const d1 = q1.clone().sub(p1);
  const d2 = q2.clone().sub(p2);
  const r = p1.clone().sub(p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  const c = d1.dot(r);
  const b = d1.dot(d2);
  const denom = a * e - b * b;
  let sParam = denom !== 0 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
  let t = (b * sParam + f) / e;
  if (t < 0) {
    t = 0;
    sParam = Math.min(1, Math.max(0, -c / a));
  } else if (t > 1) {
    t = 1;
    sParam = Math.min(1, Math.max(0, (b - c) / a));
  }
  c1.copy(p1).add(d1.multiplyScalar(sParam));
  c2.copy(p2).add(d2.multiplyScalar(t));
}

// ───────────────────────── 違規標記 ─────────────────────────

interface MarkerItem {
  key: string;
  p: Vec3Mm;
  color: string;
  label: string;
}

const markerMats = new Map<string, MeshBasicMaterial>();
const markerMat = (color: string) => {
  let m = markerMats.get(color);
  if (!m) {
    m = new MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 });
    markerMats.set(color, m);
  }
  return m;
};

function Markers({ items }: { items: readonly MarkerItem[] }) {
  const byColor = useMemo(() => {
    const map = new Map<string, ReturnType<typeof mergeAll>>();
    const groups = new Map<string, MarkerItem[]>();
    for (const it of items) groups.set(it.color, [...(groups.get(it.color) ?? []), it]);
    for (const [c, list] of groups) {
      map.set(
        c,
        mergeAll(
          list.map((it) => {
            const g = new OctahedronGeometry(s(45));
            g.translate(s(it.p.x), s(it.p.y), s(it.p.z));
            return g;
          }),
        ),
      );
    }
    return [...map.entries()];
  }, [items]);
  // 相近（同 400mm 格）的標籤往上堆疊，避免重疊
  const stacked = useMemo(() => {
    const seen = new Map<string, number>();
    return items.slice(0, 12).map((it) => {
      const cell = `${Math.round(it.p.x / 400)},${Math.round(it.p.y / 400)},${Math.round(it.p.z / 400)}`;
      const k = seen.get(cell) ?? 0;
      seen.set(cell, k + 1);
      return { it, k };
    });
  }, [items]);
  return (
    <>
      {byColor.map(([c, g]) => (
        <mesh key={c} geometry={g} material={markerMat(c)} renderOrder={20} raycast={() => null} />
      ))}
      {stacked.map(({ it, k }) => (
        <Html key={it.key} position={[s(it.p.x), s(it.p.y + 90), s(it.p.z)]} center zIndexRange={[20, 0]}>
          <div style={{ ...labelBase, color: it.color, border: `1px solid ${it.color}`, transform: `translateY(${-k * 22}px)` }}>{it.label}</div>
        </Html>
      ))}
    </>
  );
}

const LIVE_LABEL: Record<string, string> = {
  'collision.hard': '硬碰撞 穿透',
  'clearance.chemical': '化學管淨距',
  'clearance.door-swing': '侵入開門淨空',
  'clearance.service-box': '侵入維修淨空',
};

function issueItems(issues: readonly ValidationIssue[], prefix: string, live: boolean): MarkerItem[] {
  return issues
    .filter((i) => i.focusMm && (i.severity === 'fail' || i.severity === 'warn'))
    .map((i, k) => {
      const color = i.severity === 'fail' ? PALETTE.violation : PALETTE.clearance.color;
      const mm = i.measuredMm !== undefined ? ` ${i.measuredMm.toFixed(1)} mm` : '';
      const label = live ? `${LIVE_LABEL[i.ruleKey] ?? i.ruleKey}${mm}` : `${i.severity === 'fail' ? 'FAIL' : 'WARN'}｜${i.message.length > 26 ? `${i.message.slice(0, 26)}…` : i.message}`;
      return { key: `${prefix}${k}${i.ruleKey}`, p: i.focusMm as Vec3Mm, color, label };
    });
}

/** 進行中管路的即時硬碰撞／淨空回饋（250ms 去抖；只顯示，不寫入 store.issues） */
export function LiveFeedback() {
  const entities = useSession((st) => st.entities);
  const activeRun = useSession((st) => st.activeRunUid);
  const levelId = useSession((st) => st.levelId);
  const sceneId = useSession((st) => st.sceneId);
  const ruleSet = useSession((st) => st.ruleSet);
  const features = useSession((st) => st.features);
  const [items, setItems] = useState<MarkerItem[]>([]);
  useEffect(() => {
    if (!activeRun || !levelId || !sceneId) {
      setItems([]);
      return;
    }
    const t = window.setTimeout(() => {
      try {
        const issues = runLevelValidation({ levelId, sceneId, ruleSet, entities, features }).filter(
          (i) => (i.ruleKey === 'collision.hard' || i.ruleKey.startsWith('clearance.')) && i.entityUids.includes(activeRun),
        );
        setItems(issueItems(issues, 'live', true));
      } catch {
        setItems([]);
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [entities, activeRun, levelId, sceneId, ruleSet, features]);
  return items.length ? <Markers items={items} /> : null;
}

/** 提交驗收後：fail 紅／warn 琥珀標記 */
export function SubmittedCallouts() {
  const submitted = useSession((st) => st.submitted);
  const issues = useSession((st) => st.issues);
  const items = useMemo(() => (submitted ? issueItems(issues, 'sub', false) : []), [submitted, issues]);
  return items.length ? <Markers items={items} /> : null;
}
