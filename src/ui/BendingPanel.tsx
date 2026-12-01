/**
 * T4-2 右側情境彎管計算面板（寬 256px，B 開關，§5.3-3）。
 * 所有幾何數值來自 Core Engine（./engine 轉接 src/core/bending）；門檻來自 src/data/rules；
 * 鞋模半徑來自 src/data/catalog。UI 僅負責輸入與顯示。
 * Gate 1：RSG R＝CACTUS 鞋模中心半徑；扣除／伸長為「計算值（非カクタス官方表）」；EMT 不現場彎管 → DS03。
 */
import { useMemo, type ReactNode } from 'react';
import { PARTS, getConduit, getShoeForSize } from '../data/catalog';
import { RULE_SETS } from '../data/rules';
import { SCENES } from '../data/scenes';
import { useSession } from '../store/useSession';
import type { BenderShoeSpec, EmtSizeId, PartSpec, RsgSizeId } from '../types';
import { useActiveSize, useSceneId, useSelectedRun } from './context';
import { existingRunBendDeg, readBend90, readEmtFactoryOffset, readOffset, readSaddle } from './engine';
import { useStepProgress } from './MissionGuide';
import { useUi, type BendKind } from './uiStore';

const ANGLES: readonly number[] = [15, 22.5, 30, 45, 90];
const KINDS: readonly { id: BendKind; label: string }[] = [
  { id: 'bend90', label: '90°' },
  { id: 'offset', label: 'Offset' },
  { id: 'saddle3', label: '3點鞍' },
  { id: 'saddle4', label: '4點鞍' },
];
/** 計量條顯示上限（只影響刻度，不是法規門檻） */
const GAUGE_MAX_DEG = 450;

const mm = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(1));
const deg = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

function Readout({ k, v, unit = 'mm', testId }: { k: string; v: string; unit?: string; testId?: string }) {
  return (
    <div className="readout" data-testid={testId}>
      <div className="readout__k">{k}</div>
      <div className="readout__v">
        {v}
        {v !== '—' && <small>{unit}</small>}
      </div>
    </div>
  );
}

function CumulativeGauge({ totalDeg, warnAbove, failAbove }: { totalDeg: number; warnAbove: number; failAbove: number }) {
  const tone = totalDeg > failAbove ? 'fail' : totalDeg > warnAbove ? 'warn' : 'pass';
  const pct = (v: number) => `${Math.min(100, (v / GAUGE_MAX_DEG) * 100)}%`;
  return (
    <div data-testid="bend-gauge" data-tone={tone}>
      <div className="field-label">
        <span>累計彎角（兩拉線盒間）</span>
        <b className={`num sev--${tone}`} data-testid="bend-gauge-value">
          {deg(totalDeg)}° / {failAbove}°
        </b>
      </div>
      <div className="gauge">
        <div className="gauge__fill" style={{ width: pct(totalDeg), background: `var(--state-${tone})` }} />
        <div className="gauge__tick" style={{ left: pct(warnAbove) }} />
        <div className="gauge__tick" style={{ left: pct(failAbove) }} />
      </div>
      <div className="gauge__scale num">
        <span style={{ left: '0%', transform: 'none' }}>0</span>
        <span style={{ left: pct(warnAbove) }}>{warnAbove}</span>
        <span style={{ left: pct(failAbove) }}>{failAbove}</span>
      </div>
    </div>
  );
}

function EmtFactoryInfo({ size }: { size: EmtSizeId }) {
  const ds03: PartSpec | undefined = useMemo(() => PARTS.find((p) => p.kind === 'emt-normal-bend' && p.sizes.includes(size)), [size]);
  const fo = readEmtFactoryOffset(size);
  return (
    <>
      <div className="notice" data-testid="emt-notice">
        <b>EMT 不現場彎管</b>（Gate 1 決議 1）。方向變化一律使用 Panasonic 成品彎頭 DS03；Z 形偏移＝兩個 DS03＋カップリング。
      </div>
      <div className="readouts">
        <Readout k={`成品彎頭 ${ds03?.model ?? '—'} R`} v={mm(ds03?.dims.centerRadiusMm)} testId="ro-ds03-r" />
        <Readout k="直管部 L2" v={mm(ds03?.dims.legLengthMm)} />
        <Readout k="Z 偏移最小量" v={mm(fo?.minOffsetMm)} testId="ro-emt-min-offset" />
        <Readout k="Z 偏移累計角" v={fo ? deg(fo.cumulativeDeg) : '—'} unit="°" />
      </div>
      <div className="calc-tag">Z 偏移最小量為計算值 2×(R＋L2)</div>
    </>
  );
}

/** RSG 彎管輸入＋讀數（hook：每次 render 都呼叫，EMT 時回傳空節點） */
function useRsgBending(size: RsgSizeId | null, shoe: BenderShoeSpec | null): { preview: number; node: ReactNode } {
  const kind = useUi((s) => s.bendKind);
  const angleDeg = useUi((s) => s.angleDeg);
  const offsetMm = useUi((s) => s.offsetMm);
  const obstacleId = useUi((s) => s.saddleObstacleId);
  const setKind = useUi((s) => s.setBendKind);
  const setAngle = useUi((s) => s.setAngle);
  const setOffset = useUi((s) => s.setOffset);
  const setObstacle = useUi((s) => s.setSaddleObstacle);
  const sceneId = useSceneId();
  const obstacles = SCENES[sceneId].obstacles;
  const obstacle = obstacles.find((o) => o.id === obstacleId) ?? obstacles[0];
  const isSaddle = kind === 'saddle3' || kind === 'saddle4';
  const effAngle = kind === 'bend90' ? 90 : angleDeg;
  if (!size || !shoe) return { preview: 0, node: null };

  const b90 = kind === 'bend90' ? readBend90(size) : null;
  const off = kind === 'offset' ? readOffset({ offsetMm, angleDeg: effAngle }) : null;
  const sad =
    isSaddle && obstacle
      ? readSaddle({ points: kind === 'saddle3' ? 3 : 4, obstacleOdMm: obstacle.odMm, clearanceMm: offsetMm, angleDeg: effAngle })
      : null;

  const r1 = kind === 'bend90' ? { k: '弧長 πR/2', v: b90?.arcLengthMm } : kind === 'offset' ? { k: 'Travel 彎點距', v: off?.travelMm } : { k: 'Rise 越高', v: sad?.riseMm };
  const r2 = kind === 'bend90' ? { k: '伸長量 Gain', v: b90?.gainMm } : { k: 'Shrink 縮短量', v: kind === 'offset' ? off?.shrinkMm : sad?.shrinkMm };
  const preview = kind === 'bend90' ? (b90 ? 90 : 0) : (off?.cumulativeDeg ?? sad?.cumulativeDeg ?? 0);

  return {
    preview,
    node: (
      <>
        <div>
          <div className="seg" style={{ display: 'flex' }} role="group" aria-label="彎管型態">
            {KINDS.map((k) => (
              <button key={k.id} className="hud-btn" style={{ flex: 1, justifyContent: 'center' }} aria-pressed={kind === k.id} onClick={() => setKind(k.id)} data-testid={`bend-kind-${k.id}`}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="field-label">
            <span>{kind === 'saddle3' ? '中心彎角' : '彎角 θ'}</span>
            <b className="num">{deg(effAngle)}°</b>
          </div>
          <div className="angle-row">
            {ANGLES.map((a) => (
              <button key={a} className="hud-btn" aria-pressed={effAngle === a} disabled={kind === 'bend90'} onClick={() => setAngle(a)} data-testid={`angle-${a}`}>
                {deg(a)}°
              </button>
            ))}
          </div>
        </div>
        {kind !== 'bend90' && (
          <div>
            <div className="field-label">
              <span>{isSaddle ? '障礙淨空' : '偏移量 O'}</span>
              <b className="num" data-testid="offset-value">
                {offsetMm} mm
              </b>
            </div>
            <input
              className="hud-range"
              type="range"
              min={isSaddle ? 0 : 20}
              max={isSaddle ? 300 : 1000}
              step={isSaddle ? 5 : 10}
              value={offsetMm}
              onChange={(e) => setOffset(Number(e.target.value))}
              aria-label={isSaddle ? '障礙淨空' : '偏移量'}
              data-testid="offset-slider"
            />
            {isSaddle && (
              <select className="hud-select" style={{ width: '100%', marginTop: 4 }} value={obstacle?.id ?? ''} onChange={(e) => setObstacle(e.target.value)} aria-label="障礙物">
                {obstacles.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label.zhTW} Ø{o.odMm}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <div className="readouts">
          <Readout k={r1.k} v={mm(r1.v)} testId="ro-1" />
          <Readout k={r2.k} v={mm(r2.v)} testId="ro-2" />
          <Readout k="中心半徑 R＝鞋模" v={mm(shoe.centerRadiusMm)} testId="ro-radius" />
          <ChemClearance />
        </div>
        <div className="calc-tag">扣除值／伸長量＝計算值（非カクタス官方表）</div>
      </>
    ),
  };
}

function ChemClearance() {
  const ruleSet = useSession((s) => s.ruleSet);
  const issues = useSession((s) => s.issues);
  const req = RULE_SETS[ruleSet].chemicalClearanceMm;
  const measured = issues.find((i) => i.ruleKey === 'chemicalClearanceMm' && i.measuredMm != null)?.measuredMm;
  return <Readout k={`化學管淨距 ≥${req}`} v={mm(measured)} testId="ro-chem" />;
}

export function BendingPanel() {
  const open = useSession((s) => s.bendPanelOpen);
  const toggle = useSession((s) => s.toggleBendPanel);
  const mode = useSession((s) => s.mode);
  const ruleSet = useSession((s) => s.ruleSet);
  const size = useActiveSize();
  const run = useSelectedRun();
  const progress = useStepProgress();
  const conduit = getConduit(size);
  const isEmt = conduit.system === 'EMT';
  const shoe = isEmt ? null : getShoeForSize(size);
  const rsg = useRsgBending(isEmt ? null : (size as RsgSizeId), shoe);
  const { warnAboveDeg, failAboveDeg } = RULE_SETS[ruleSet].cumulativeBend;
  const total = existingRunBendDeg(run) + rsg.preview;
  const stepTip = progress.steps[progress.current]?.tip;

  if (!open) return null;

  return (
    <aside className="hud-island panel inspector" data-testid="bending-panel" data-hud-island="inspector">
      <div className="panel__head">
        <span className="panel__title">
          彎管計算 <span className="num muted">{size} · OD {conduit.odMm}</span>
        </span>
        <span className="muted num" style={{ fontSize: 10.5 }} title="CACTUS 鞋模／單次推壓上限">
          {shoe ? `${shoe.id.replace('cactus-', '')} · ≤${shoe.maxAnglePerPushDeg}°/次` : `OD ${conduit.odMm}`}
        </span>
        <button className="hud-btn hud-btn--icon" onClick={toggle} aria-label="關閉彎管面板" title="關閉（B）" data-testid="bend-close">
          ✕
        </button>
      </div>
      <div className="panel__body">
        {isEmt ? <EmtFactoryInfo size={size as EmtSizeId} /> : rsg.node}
        <CumulativeGauge totalDeg={total} warnAbove={warnAboveDeg} failAbove={failAboveDeg} />
        {mode === 'guided' && (
          <div className="tip-card" data-testid="field-tip">
            <b>現場眉角</b>
            {stepTip ??
              (shoe ? `${shoe.id.replace('cactus-', '')} 中心 R${shoe.centerRadiusMm}，內 R${shoe.innerRadiusMm}；畫線前先確認鞋模與管徑一致。` : 'EMT 以 DS03 成品彎頭轉向，不上彎管器。')}
          </div>
        )}
      </div>
    </aside>
  );
}
