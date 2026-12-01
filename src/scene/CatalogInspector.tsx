/**
 * [3D BIM Dev] T2-5 Catalog Inspector（Gate 2 人類目視審核頁）。
 * 左側：全部電線管／零件／機台（依分類分組，中日英名＋廠牌＋品番）；右側：360° 自轉檢視＋尺寸標註
 * （drei <Html> DOM 標籤，不用 <Text>，零貼圖）；資訊卡顯示 sourceRef、近似／公司實務／待確認徽章。
 * `?view=inspector&item=<id>` 可直接開啟指定項目。
 */
import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Box3, Matrix4, MOUSE, Vector3 } from 'three';
import { CONDUITS, PARTS, getPart } from '../data/catalog';
import { EQUIPMENT } from '../data/equipment';
import { PALETTE, type ColorModeId } from '../data/palette';
import {
  boundsOf,
  buildClearanceGeometry,
  buildConduitStraight,
  buildEquipmentGeometry,
  buildPartGeometry,
  buildRackClampAssembly,
  buildRackLayout,
  getClearanceMaterial,
  getLineMaterial,
  linesFromMm,
  s,
  type PartGeometry,
} from '../core/geometry';
import type { ConduitSpec, ConduitSystem, EquipmentSpec, PartSpec, SourceRef, TriName } from '../types';
import { DashedLines, PartMesh } from './PartMesh';
import { Lights } from './BimScene';

type Item =
  | { type: 'conduit'; id: string; spec: ConduitSpec }
  | { type: 'part'; id: string; spec: PartSpec }
  | { type: 'equipment'; id: string; spec: EquipmentSpec };

const GROUPS: { key: string; label: string; items: Item[] }[] = [
  { key: 'conduit', label: '電線管 Conduit（EMT／RSG）', items: CONDUITS.map((c) => ({ type: 'conduit', id: c.id, spec: c })) },
  ...(
    [
      ['conduit-fitting', '管配件／拉線盒 Fittings'],
      ['explosion-proof', '防爆零件 Explosion-proof'],
      ['support', '支撐 Supports'],
      ['tray', '線槽 Cable rack'],
    ] as const
  ).map(([cat, label]) => ({
    key: cat,
    label,
    items: PARTS.filter((p) => p.category === cat).map((p): Item => ({ type: 'part', id: p.id, spec: p })),
  })),
  { key: 'equipment', label: '機台 Equipment', items: EQUIPMENT.map((e) => ({ type: 'equipment', id: e.id, spec: e })) },
];
const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

function names(it: Item): TriName {
  if (it.type === 'conduit') {
    const c = it.spec;
    return c.system === 'EMT'
      ? { zhTW: `EMT 無牙薄鋼電線管 ${c.id}`, ja: `ねじなし電線管 ${c.id}`, en: `EMT Conduit ${c.id}` }
      : { zhTW: `RSG 厚鋼電線管 ${c.id}`, ja: `厚鋼電線管 ${c.id}`, en: `RSG Conduit ${c.id}` };
  }
  return it.spec.names;
}
const maker = (it: Item) => (it.type === 'equipment' ? '—' : it.spec.maker);
const model = (it: Item) => (it.type === 'equipment' ? it.spec.kind : it.spec.model);
const sourceOf = (it: Item): SourceRef => it.spec.sourceRef;

interface Built {
  geo: PartGeometry;
  system: ConduitSystem | 'ANY';
  extras?: ReactNode;
  dims: [string, string][];
}

function build(it: Item): Built {
  if (it.type === 'conduit') {
    const c = it.spec;
    return {
      geo: buildConduitStraight(c, 600),
      system: c.system,
      dims: [
        ['外徑 OD', `${c.odMm} ±${c.odTolMm}`],
        ['管厚 t', `${c.wallMm}`],
        ['內徑 ID', `${c.idMm}`],
        ['定尺', `${c.stockLengthMm}（預覽 600）`],
        ['kg/m', `${c.massKgPerM}`],
        ...(c.thread ? ([['螺紋', `${c.thread.name} ${c.thread.threadsPerInch} 山 P${c.thread.pitchMm}`]] as [string, string][]) : []),
      ],
    };
  }
  if (it.type === 'equipment') {
    const e = it.spec;
    const g = buildEquipmentGeometry(e);
    const cl = buildClearanceGeometry(e);
    return {
      geo: g,
      system: 'ANY',
      extras: (
        <>
          <lineSegments geometry={g.portLines} material={getLineMaterial(PALETTE.ghost.color)} />
          {e.ports.map((p) => (
            <Html key={p.id} position={[s(p.positionMm.x + p.normal.x * 170), s(p.positionMm.y + p.normal.y * 170), s(p.positionMm.z + p.normal.z * 170)]} center zIndexRange={[10, 0]}>
              <div className="whitespace-nowrap rounded border border-cyan-500 bg-white/90 px-1 text-[10px] text-cyan-700">{p.id}</div>
            </Html>
          ))}
          {(cl.fill.getAttribute('position')?.count ?? 0) > 0 && (
            <>
              <mesh geometry={cl.fill} material={getClearanceMaterial()} />
              <DashedLines geometry={cl.outline} color={PALETTE.clearance.color} />
            </>
          )}
        </>
      ),
      dims: [
        ['外形 W×D×H', `${e.sizeMm.w}×${e.sizeMm.d}×${e.sizeMm.h}`],
        ...e.solids.map((x): [string, string] => [x.label.zhTW, `X ${x.aabb.min.x}–${x.aabb.max.x}／Y ${x.aabb.min.y}–${x.aabb.max.y}／Z ${x.aabb.min.z}–${x.aabb.max.z}`]),
        ...e.ports.map((p): [string, string] => [`端口 ${p.id}`, `(${p.positionMm.x}, ${p.positionMm.y}, ${p.positionMm.z}) n=(${p.normal.x},${p.normal.y},${p.normal.z})`]),
        ...e.clearances.map((c): [string, string] => [c.label.zhTW, c.kind === 'box' ? 'box' : `R${c.radiusMm} H${c.heightMm} sweep ${c.sweepDeg}°`]),
      ],
    };
  }
  const p = it.spec;
  const dims: [string, string][] = [
    ...Object.entries(p.dims).map(([k, v]): [string, string] => [k, `${v}`]),
    ...Object.entries(p.counts ?? {}).map(([k, v]): [string, string] => [`${k}（數量）`, `${v}`]),
  ];
  const system = p.systems.length === 1 ? (p.systems[0] ?? 'ANY') : 'ANY';
  if (p.kind === 'rack-conduit-bracket') {
    // 組合預覽：金具＋パイラッククリップ（25C22C）＋QR30 親桁 300mm 短段
    const rack = getPart('negurosu-QR30');
    const side = p.model === 'K10L' ? 'bottom' : 'top';
    const asm = buildRackClampAssembly(p, getPart('negurosu-25C22C'), rack, side, 25.4);
    const lay = buildRackLayout(rack, -150, 150);
    const W = rack.dims.widthMm ?? 300;
    const H = rack.dims.sideRailHeightMm ?? 100;
    const m = new Matrix4().makeTranslation(0, side === 'top' ? -s(H) : 0, -s(W / 2));
    return {
      geo: { ...asm, pieces: [...asm.pieces, { ...lay.rails, geometry: lay.rails.geometry.clone().applyMatrix4(m) }] },
      system,
      dims: [...dims, ['組合預覽', `${side === 'top' ? '上緣' : '下緣'}＋25C22C（E25）＋QR30 親桁短段`]],
    };
  }
  return { geo: buildPartGeometry(p), system, dims };
}

function DimensionAnnotations({ box }: { box: Box3 }) {
  const { min, max } = box;
  const size = box.getSize(new Vector3());
  const o = Math.max(size.x, size.y, size.z) * 0.08 + 0.002;
  const lines = useMemo(
    () =>
      linesFromMm(
        [
          // X：底前緣下方
          min.x, min.y - o, max.z + o, max.x, min.y - o, max.z + o,
          // Y：右前緣
          max.x + o, min.y, max.z + o, max.x + o, max.y, max.z + o,
          // Z：右下緣
          max.x + o, min.y - o, min.z, max.x + o, min.y - o, max.z,
        ].map((v) => v / s(1)),
      ),
    [min.x, min.y, min.z, max.x, max.y, max.z, o],
  );
  const lbl = (v: number, axis: string) => (
    <div className="whitespace-nowrap rounded border border-slate-300 bg-white/90 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-700">
      {axis} {(v * 1000).toFixed(1)} mm
    </div>
  );
  return (
    <>
      <lineSegments geometry={lines} material={getLineMaterial('#0F172A')} />
      <Html position={[(min.x + max.x) / 2, min.y - o * 1.6, max.z + o]} center zIndexRange={[10, 0]}>
        {lbl(size.x, 'X')}
      </Html>
      <Html position={[max.x + o * 1.6, (min.y + max.y) / 2, max.z + o]} center zIndexRange={[10, 0]}>
        {lbl(size.y, 'Y')}
      </Html>
      <Html position={[max.x + o * 1.6, min.y - o * 1.6, (min.z + max.z) / 2]} center zIndexRange={[10, 0]}>
        {lbl(size.z, 'Z')}
      </Html>
    </>
  );
}

function Stage({ item, colorMode, rotate }: { item: Item; colorMode: ColorModeId; rotate: boolean }) {
  const built = useMemo(() => build(item), [item]);
  const box = useMemo(() => boundsOf(built.geo.pieces, built.geo.lines), [built]);
  const center = box.getCenter(new Vector3());
  const radius = Math.max(box.getSize(new Vector3()).length() / 2, 0.01);
  const camPos: [number, number, number] = [radius * 2.6, radius * 2.0, radius * 3.6];
  const camera = useThree((st) => st.camera);
  useLayoutEffect(() => {
    camera.position.set(...camPos);
    camera.near = radius / 200;
    camera.far = radius * 100;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, item.id]);
  return (
    <>
      <Lights />
      <group position={[-center.x, -center.y, -center.z]}>
        <PartMesh part={built.geo} system={built.system} colorMode={colorMode} />
        {built.extras}
        <DimensionAnnotations box={box} />
      </group>
      <OrbitControls
        key={item.id}
        makeDefault
        autoRotate={rotate}
        autoRotateSpeed={1.2}
        target={[0, 0, 0]}
        mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE }}
        minDistance={radius * 0.3}
        maxDistance={radius * 12}
      />
    </>
  );
}

function Badge({ tone, children }: { tone: 'amber' | 'violet' | 'red' | 'slate' | 'cyan'; children: ReactNode }) {
  const cls = {
    amber: 'border-amber-500 bg-amber-50 text-amber-800',
    violet: 'border-violet-500 bg-violet-50 text-violet-800',
    red: 'border-red-500 bg-red-50 text-red-700',
    slate: 'border-slate-300 bg-slate-50 text-slate-700',
    cyan: 'border-cyan-500 bg-cyan-50 text-cyan-800',
  }[tone];
  return <span className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
}

function pendingOf(it: Item) {
  if (it.type !== 'part') return [];
  return buildPartGeometry(it.spec).pending.concat(it.spec.kind === 'rack-conduit-bracket' ? buildPartGeometry(getPart('negurosu-25C22C')).pending : []);
}

function InfoCard({ item }: { item: Item }) {
  const built = useMemo(() => build(item), [item]);
  const n = names(item);
  const src = sourceOf(item);
  const pending = pendingOf(item);
  const approximate = item.type === 'part' ? item.spec.approximate : undefined;
  const practice = item.type === 'part' ? item.spec.practiceNote : undefined;
  return (
    <div className="max-h-full w-full overflow-y-auto p-2 text-[12px] text-slate-800 shadow-sm" data-testid="inspector-info">
      <div className="text-[14px] font-semibold">{n.zhTW}</div>
      <div className="text-slate-500">{n.ja}</div>
      <div className="text-slate-500">{n.en}</div>
      <div className="mt-1 font-mono tabular-nums">
        {maker(item)} ｜ {model(item)}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        <Badge tone="slate">{src.kind}／{src.confidence}</Badge>
        {approximate && <Badge tone="amber">近似 approximate</Badge>}
        {practice && <Badge tone="violet">{practice}</Badge>}
        {pending.length > 0 && <Badge tone="red">待確認 ×{pending.length}</Badge>}
        {item.type === 'equipment' && item.spec.sourceRef.kind !== 'design-assumption' && item.spec.sourceRef.note && <Badge tone="amber">含教學假設值</Badge>}
      </div>
      {approximate && <p className="mt-1 text-amber-800">近似：{approximate.reason}</p>}
      {pending.length > 0 && (
        <div className="mt-2 rounded border border-red-200 bg-red-50 p-2" data-testid="pending-list">
          <div className="font-semibold text-red-700">待確認（型錄未標，Gate 1 第 4 輪：建模前需人類確認）</div>
          <ul className="mt-1 list-disc pl-4">
            {pending.map((p) => (
              <li key={p.key}>
                <span className="font-medium">{p.handling === 'envelope' ? '［包絡示意］' : '［未建模］'}</span>
                {p.label}
              </li>
            ))}
          </ul>
        </div>
      )}
      <table className="mt-2 w-full font-mono tabular-nums">
        <tbody>
          {built.dims.map(([k, v]) => (
            <tr key={k} className="border-t border-slate-100 align-top">
              <td className="pr-2 text-slate-500">{k}</td>
              <td className="text-right">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {built.geo.notes.filter(Boolean).length > 0 && (
        <ul className="mt-2 list-disc pl-4 text-slate-600">
          {built.geo.notes.filter(Boolean).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      <div className="mt-2 border-t border-slate-200 pt-2 text-slate-600">
        <div className="font-semibold text-slate-700">出處 sourceRef</div>
        {src.url && (
          <a className="break-all text-cyan-700 underline" href={src.url} target="_blank" rel="noreferrer">
            {src.url}
          </a>
        )}
        {src.doc && <div>{src.doc}</div>}
        {src.specRef && <div>規格：{src.specRef}</div>}
        {src.note && <div>註：{src.note}</div>}
      </div>
    </div>
  );
}

/** Catalog Inspector（Gate 2 審核頁）：自帶 <Canvas>，children 掛在 Canvas 內 */
export function CatalogInspector({ children }: { children?: ReactNode }) {
  const initial = new URLSearchParams(window.location.search).get('item');
  const [selId, setSelId] = useState<string>(ALL_ITEMS.find((i) => i.id === initial)?.id ?? 'E25');
  const [query, setQuery] = useState('');
  const [colorMode, setColorMode] = useState<ColorModeId>('real');
  const [rotate, setRotate] = useState(true);
  const item = ALL_ITEMS.find((i) => i.id === selId) ?? (ALL_ITEMS[0] as Item);
  const q = query.trim().toLowerCase();
  const match = (it: Item) => {
    if (!q) return true;
    const n = names(it);
    return [it.id, n.zhTW, n.ja, n.en, maker(it), model(it)].some((x) => x.toLowerCase().includes(q));
  };
  return (
    <div className="flex h-full w-full bg-[#F4F6F8] text-slate-800" data-testid="catalog-inspector">
      <aside className="flex w-[320px] shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-3">
          <div className="text-[14px] font-semibold">Catalog Inspector（Gate 2）</div>
          <input
            className="mt-2 w-full rounded border border-slate-300 px-2 py-1 text-[12px]"
            placeholder="搜尋 品番／名稱／廠牌"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex-1 overflow-y-auto">
          {GROUPS.map((g) => {
            const items = g.items.filter(match);
            if (!items.length) return null;
            return (
              <section key={g.key}>
                <div className="sticky top-0 z-10 border-y border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
                  {g.label}（{items.length}）
                </div>
                {items.map((it) => {
                  const n = names(it);
                  const active = it.id === item.id;
                  const pend = it.type === 'part' && buildPartGeometry(it.spec).pending.length > 0;
                  return (
                    <button
                      key={it.id}
                      data-testid={`inspector-item-${it.id}`}
                      onClick={() => setSelId(it.id)}
                      className={`block w-full border-b border-slate-100 px-3 py-1.5 text-left text-[12px] ${active ? 'bg-cyan-50' : 'hover:bg-slate-50'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{n.zhTW}</span>
                        {pend && <span className="shrink-0 rounded border border-red-400 px-1 text-[10px] text-red-600">待確認</span>}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {n.ja} ｜ {maker(it)} ｜ <span className="font-mono">{model(it)}</span>
                      </div>
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
      </aside>
      <main className="relative min-w-0 flex-1">
        <Canvas data-testid="inspector-canvas" shadows={false} dpr={[1, 2]} camera={{ fov: 40 }}>
          <color attach="background" args={['#F4F6F8']} />
          <Stage key={item.id} item={item} colorMode={colorMode} rotate={rotate} />
          {children}
        </Canvas>
        <div className="absolute bottom-3 left-3 flex gap-2 text-[12px]">
          <button className="rounded border border-slate-300 bg-white px-2 py-1" onClick={() => setRotate((r) => !r)}>
            {rotate ? '停止 360° 自轉' : '360° 自轉'}
          </button>
          <button className="rounded border border-slate-300 bg-white px-2 py-1" onClick={() => setColorMode((m) => (m === 'real' ? 'bim' : 'real'))}>
            配色：{colorMode === 'real' ? '實物鍍鋅＋色帶' : 'BIM 全色'}
          </button>
          <span className="rounded border border-slate-200 bg-white/80 px-2 py-1 text-slate-500">拖曳旋轉・中鍵平移・滾輪縮放・半透明虛線＝待確認包絡</span>
        </div>
      </main>
      <div className="flex w-[380px] shrink-0 flex-col border-l border-slate-200 bg-white p-2">
        <InfoCard item={item} />
      </div>
    </div>
  );
}
