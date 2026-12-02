/**
 * T4-2 左側實物材料欄（寬 224px，可收合，§5.3-2）。
 * 4 頁籤：鋼管（管材＋一般配件）／防爆／支撐／線槽。
 * 每張卡：繁中主名＋日／英副名＋廠牌＋品番＋真實 mm 規格＋法規色點＋NX/EX 區域徽章
 * ＋ practiceNote（公司實務作法）／approximate（近似）徽章。
 * 依目前場景區域過濾：EX 場景隱藏 EMT 與 QR 線槽等僅限 NX 的料件。
 */
import { useMemo } from 'react';
import { CONDUITS, PARTS } from '../data/catalog';
import { COLOR_MODES } from '../data/palette';
import { useSession } from '../store/useSession';
import type { ConduitSpec, ConduitSystem, PartCategory, PartSpec, Zone } from '../types';
import { useActiveSize, useLevel, useZone } from './context';
import { useUi, type DockTab } from './uiStore';

const TABS: readonly { id: DockTab; label: string; category: PartCategory }[] = [
  { id: 'conduit', label: '鋼管', category: 'conduit-fitting' },
  { id: 'ex', label: '防爆', category: 'explosion-proof' },
  { id: 'support', label: '支撐', category: 'support' },
  { id: 'tray', label: '線槽', category: 'tray' },
];

/** 規格鍵的顯示縮寫（只改標籤，不改數值） */
const DIM_LABEL: Readonly<Record<string, string>> = {
  odMm: 'OD',
  boreMm: 'φd',
  lengthMm: 'L',
  overallLengthMm: 'L',
  widthMm: 'W',
  heightMm: 'H',
  depthMm: 'D',
  thicknessMm: 't',
  wallMm: 't',
  centerRadiusMm: 'R',
  legLengthMm: 'L2',
  bodyOdMm: 'φD',
  sideRailHeightMm: '親桁H',
};

function dimLabel(key: string): string {
  return DIM_LABEL[key] ?? key.replace(/Mm$/, '');
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function specLine(p: PartSpec): string {
  return Object.entries(p.dims)
    .slice(0, 3)
    .map(([k, v]) => `${dimLabel(k)} ${fmt(v)}`)
    .join(' · ');
}

function ZoneBadges({ zones }: { zones: readonly Zone[] }) {
  return (
    <>
      {zones.includes('NX') && <span className="badge badge--nx">NX</span>}
      {zones.includes('EX') && <span className="badge badge--ex">EX</span>}
    </>
  );
}

function useSystemDot(): (systems: readonly ConduitSystem[]) => string {
  const colorMode = useSession((s) => s.colorMode);
  const m = COLOR_MODES[colorMode];
  return (systems) => (systems.includes('RSG') && !systems.includes('EMT') ? m.rsg.band : m.emt.band);
}

function ConduitCard({ c, selected, onPick, dot }: { c: ConduitSpec; selected: boolean; onPick(): void; dot: string }) {
  const zones: readonly Zone[] = c.system === 'EMT' ? ['NX'] : ['NX', 'EX'];
  return (
    <button className={`part-card${selected ? ' is-selected' : ''}`} onClick={onPick} data-testid={`conduit-${c.id}`} aria-pressed={selected}>
      <div className="part-card__row">
        <span className="part-card__name">
          {c.system === 'EMT' ? 'EMT 薄鋼管' : 'RSG 厚鋼管'} {c.id}
          {c.nominalInch ? <span className="muted num"> {c.nominalInch}</span> : null}
        </span>
        <span className="dot" style={{ background: dot }} />
      </div>
      <div className="part-card__sub">{c.system === 'EMT' ? 'ねじなし電線管 E / EMT' : '厚鋼電線管 G / RSG'}</div>
      <div className="part-card__spec num">
        OD {fmt(c.odMm)} · t {fmt(c.wallMm)} · ID {fmt(c.idMm)}
      </div>
      <div className="badges">
        <span className="badge">{c.maker} {c.model}</span>
        <ZoneBadges zones={zones} />
      </div>
    </button>
  );
}

function PartCard({ p, selected, onPick, dot }: { p: PartSpec; selected: boolean; onPick(): void; dot: string }) {
  return (
    <button
      className={`part-card${selected ? ' is-selected' : ''}`}
      onClick={onPick}
      title={`${p.names.zhTW}\n${p.names.ja}\n${p.names.en}`}
      data-testid={`part-${p.id}`}
      aria-pressed={selected}
    >
      <div className="part-card__row">
        <span className="part-card__name">{p.names.zhTW}</span>
        <span className="dot" style={{ background: dot }} />
      </div>
      <div className="part-card__sub">
        {p.names.ja} / {p.names.en}
      </div>
      <div className="part-card__spec num">{specLine(p)}</div>
      <div className="badges">
        <span className="badge">
          {p.maker} {p.model}
        </span>
        <ZoneBadges zones={p.zones} />
        {p.practiceNote && (
          <span className="badge badge--note" title={p.practiceNote}>
            {p.practiceNote.length > 10 ? '公司實務作法' : p.practiceNote}
          </span>
        )}
        {p.approximate && (
          <span className="badge badge--warn" title={p.approximate.reason}>
            近似
          </span>
        )}
      </div>
    </button>
  );
}

export function MaterialDock() {
  const open = useUi((s) => s.dockOpen);
  const tab = useUi((s) => s.dockTab);
  const placingPartId = useSession((s) => s.placingPartId);
  const setPlacingPart = useSession((s) => s.setPlacingPart);
  const setActiveSize = useSession((s) => s.setActiveSize);
  const setOpen = useUi((s) => s.setDockOpen);
  const setTab = useUi((s) => s.setDockTab);
  const activeSize = useActiveSize();
  const level = useLevel();
  const zone = useZone();
  const dot = useSystemDot();

  const category = TABS.find((t) => t.id === tab)?.category ?? 'conduit-fitting';
  const { conduits, parts, hidden } = useMemo(() => {
    // 關卡白名單：管材＝level.sizes、零件＝level.allowedPartIds；再依場景區域過濾
    const allowed = new Set(level.allowedPartIds);
    const allConduits = tab === 'conduit' ? CONDUITS.filter((c) => level.sizes.includes(c.id)) : [];
    const allParts = PARTS.filter((p) => p.category === category && allowed.has(p.id));
    const conduits = allConduits.filter((c) => zone === 'NX' || c.system === 'RSG');
    const parts = allParts.filter((p) => p.zones.includes(zone));
    return { conduits, parts, hidden: allConduits.length + allParts.length - conduits.length - parts.length };
  }, [tab, category, zone, level]);

  if (!open) {
    return (
      <button className="hud-island handle hud-btn" style={{ top: 'calc(var(--hud-gap) + var(--topbar-h) + 6px)', left: 'var(--hud-gap)' }} onClick={() => setOpen(true)} data-testid="dock-open" data-hud-island="dock">
        ▸ 材料
      </button>
    );
  }

  return (
    <aside className="hud-island panel dock" data-testid="material-dock" data-hud-island="dock">
      <div className="panel__head">
        <span className="panel__title">實物材料</span>
        <span className="muted num" style={{ fontSize: 10.5 }}>
          {zone === 'EX' ? '防爆區' : '非防爆區'} · mm
        </span>
        <button className="hud-btn hud-btn--icon" onClick={() => setOpen(false)} aria-label="收合材料欄" data-testid="dock-close">
          ◂
        </button>
      </div>
      <div className="dock__tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" className="hud-btn" aria-pressed={tab === t.id} aria-selected={tab === t.id} onClick={() => setTab(t.id)} data-testid={`dock-tab-${t.id}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="panel__body dock__list">
        {conduits.map((c) => (
          <ConduitCard key={c.id} c={c} selected={activeSize === c.id} onPick={() => setActiveSize(c.id)} dot={dot([c.system])} />
        ))}
        {parts.map((p) => (
          <PartCard key={p.id} p={p} selected={placingPartId === p.id} onPick={() => setPlacingPart(placingPartId === p.id ? null : p.id)} dot={dot(p.systems)} />
        ))}
        {conduits.length + parts.length === 0 && <div className="empty">{zone === 'EX' && tab === 'tray' ? '防爆區不設開放線槽' : '本關此分類無可用料件'}</div>}
        {hidden > 0 && (
          <div className="dock__note" data-testid="dock-hidden-note">
            已隱藏 {hidden} 項僅限{zone === 'EX' ? '非防爆（NX）' : '防爆（EX）'}區料件
          </div>
        )}
      </div>
    </aside>
  );
}
