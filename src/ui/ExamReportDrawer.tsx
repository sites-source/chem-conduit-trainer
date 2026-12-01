/**
 * T4-3 滑出式驗收報告抽屜（寬 320px，§5.3-5）。
 * 0–100 分數環、規則版本標籤、PASS/WARN/FAIL 條目（含 ruleRef）；
 * 點擊條目 → store.focusCamera(issue.focusMm) 飛鏡＋選取對應實體。
 */
import { RULE_SETS } from '../data/rules';
import { useSession } from '../store/useSession';
import type { Severity, ValidationIssue } from '../types';
import { interimScore } from './engine';
import { useUi } from './uiStore';

const SEV_LABEL: Record<Severity, string> = { pass: 'PASS', warn: 'WARN', fail: 'FAIL' };
const SEV_ORDER: Record<Severity, number> = { fail: 0, warn: 1, pass: 2 };

function ScoreRing({ score }: { score: number | null }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const v = score ?? 0;
  const tone = score == null ? 'muted' : v >= 80 ? 'pass' : v >= 60 ? 'warn' : 'fail';
  const color = tone === 'muted' ? 'var(--hud-border)' : `var(--state-${tone})`;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`分數 ${score ?? '—'}`} data-testid="score-ring">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--hud-border)" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeDasharray={`${(c * v) / 100} ${c}`}
        strokeLinecap="butt"
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="37" textAnchor="middle" fontFamily="var(--font-mono)" fontWeight="700" fontSize="15" fill="var(--text-primary)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {score ?? '—'}
      </text>
    </svg>
  );
}

function IssueItem({ issue, onFocus }: { issue: ValidationIssue; onFocus(i: ValidationIssue): void }) {
  const actionable = issue.focusMm != null || issue.entityUids.length > 0;
  return (
    <button className={`issue is-${issue.severity}`} disabled={!actionable} onClick={() => onFocus(issue)} data-testid="report-issue" data-severity={issue.severity}>
      <div className="issue__head">
        <span className={`sev sev--${issue.severity}`}>{SEV_LABEL[issue.severity]}</span>
        <span style={{ flex: 1 }}>{issue.message}</span>
        {issue.measuredMm != null && <span className="num muted">{issue.measuredMm.toFixed(1)} mm</span>}
      </div>
      <div className="issue__ref">
        依據：{issue.ruleRef}
        {actionable && <span> · 點擊飛鏡定位</span>}
      </div>
    </button>
  );
}

export function ExamReportDrawer() {
  const open = useUi((s) => s.reportOpen);
  const setOpen = useUi((s) => s.setReportOpen);
  const issues = useSession((s) => s.issues);
  const ruleSet = useSession((s) => s.ruleSet);
  const mode = useSession((s) => s.mode);
  const submitted = useSession((s) => s.submitted);
  const focusCamera = useSession((s) => s.focusCamera);
  const select = useSession((s) => s.select);

  const rs = RULE_SETS[ruleSet];
  const sorted = [...issues].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
  const count = (s: Severity) => issues.filter((i) => i.severity === s).length;
  const score = interimScore(issues);
  const title = score == null ? '尚無檢核結果' : count('fail') > 0 ? '有法規違規 · 請修正後再提交' : count('warn') > 0 ? '合格 · 有實務提醒' : '優良施工 · 符合規範';

  const onFocus = (i: ValidationIssue) => {
    if (i.focusMm) focusCamera(i.focusMm);
    const uid = i.entityUids[0];
    if (uid) select(uid);
  };

  return (
    <aside className={`hud-island drawer${open ? ' is-open' : ''}`} aria-hidden={!open} data-testid="report-drawer" data-open={open ? 'true' : 'false'} data-hud-island="drawer">
      <div className="drawer__head">
        <span className="panel__title" style={{ fontSize: 13 }}>
          施工驗收報告
        </span>
        <button className="hud-btn hud-btn--outline" onClick={() => setOpen(false)} data-testid="report-close">
          關閉
        </button>
      </div>
      <div className="drawer__body">
        <div className="score-card">
          <ScoreRing score={score} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{title}</div>
            <div className="muted" style={{ fontSize: 10.5, marginTop: 2 }}>
              規則：<span className="num" data-testid="report-ruleset">{rs.id}</span> · {rs.label}
            </div>
            <div className="muted" style={{ fontSize: 10.5 }}>
              {mode === 'guided' ? '教學引導' : '自由實戰'} · 彎管 CACTUS SB／鞋模 R
            </div>
            <div className="tally" style={{ marginTop: 4 }}>
              <span className="badge num" style={{ color: 'var(--state-pass-text)' }}>PASS {count('pass')}</span>
              <span className="badge num" style={{ color: 'var(--state-warn-text)' }}>WARN {count('warn')}</span>
              <span className="badge num" style={{ color: 'var(--state-fail-text)' }}>FAIL {count('fail')}</span>
            </div>
          </div>
        </div>
        {sorted.length === 0 ? (
          <div className="empty" data-testid="report-empty">
            {submitted ? '已提交；檢核引擎尚未回傳結果。' : '尚未提交驗收。'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {sorted.map((i, idx) => (
              <IssueItem key={`${i.ruleKey}-${idx}`} issue={i} onFocus={onFocus} />
            ))}
          </div>
        )}
        <div className="muted" style={{ fontSize: 10 }}>
          分數為暫行計分（PASS 1／WARN 0.5／FAIL 0，有 FAIL 上限 59）；正式計分規則待 T5-1。
        </div>
      </div>
      <div className="drawer__foot">
        <button className="hud-btn hud-btn--primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setOpen(false)}>
          返回 3D 場景調整
        </button>
      </div>
    </aside>
  );
}
