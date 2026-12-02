/**
 * T4-1 頂部任務列（高 48px，§5.3-1）。
 * 左：關卡徽章＋步驟膠囊；中：教學／實戰、TW_CNS／JP_JIS、配色、場景；右：提交驗收。
 * 快捷鍵由 3D 端 ShortcutController 負責，這裡只顯示提示並直接呼叫 store action。
 */
import { SCENES } from '../data/scenes';
import { RULE_SETS } from '../data/rules';
import { COLOR_MODES } from '../data/palette';
import { useSession } from '../store/useSession';
import { LEVELS } from '../data/levels';
import type { LevelConfig, LevelId, RuleSetId, SceneId } from '../types';
import { loadSolution, submitLevel, switchLevel } from './actions';
import { useLevel, useSceneId } from './context';
import { StepPills, useStepProgress } from './MissionGuide';

const RULE_IDS: readonly RuleSetId[] = ['TW_CNS', 'JP_JIS'];
const levelLabel = (id: LevelId) => `LV.${id.slice(2)}`;

export function TopBar() {
  const mode = useSession((s) => s.mode);
  const ruleSet = useSession((s) => s.ruleSet);
  const colorMode = useSession((s) => s.colorMode);
  const setMode = useSession((s) => s.setMode);
  const setRuleSet = useSession((s) => s.setRuleSet);
  const toggleColorMode = useSession((s) => s.toggleColorMode);
  const sceneId = useSceneId();
  const level = useLevel();
  const progress = useStepProgress();
  const scene = SCENES[sceneId];
  const currentStep = progress.steps[progress.current];

  const levels = Object.values(LEVELS).filter((l): l is LevelConfig => l !== undefined);
  const pickLevel = (id: LevelId) => switchLevel(id, sceneId);
  const pickScene = (id: SceneId) => switchLevel(level.id, id);

  return (
    <div className="topbar" data-testid="hud-topbar">
      <div className="hud-island topbar__left" data-hud-island="topbar-left">
        <select
          className="level-badge"
          value={level.id}
          onChange={(e) => pickLevel(e.target.value as LevelId)}
          aria-label="關卡"
          data-testid="level-select"
        >
          {levels.map((l) => (
            <option key={l.id} value={l.id}>
              {levelLabel(l.id)}
            </option>
          ))}
        </select>
        <div className="topbar__title">
          <div className="topbar__title-main">{level.title.zhTW}</div>
          <div className="topbar__title-sub">
            {mode === 'guided' && currentStep
              ? `步驟 ${progress.current + 1}：${currentStep.title.zhTW}`
              : mode === 'guided'
                ? '全部步驟完成'
                : `自由實戰 · ${level.title.ja}`}
          </div>
        </div>
        {mode === 'guided' && <StepPills progress={progress} />}
        {mode === 'guided' && (
          <button className="hud-btn hud-btn--outline" style={{ height: 24, padding: '0 6px', fontSize: 11 }} onClick={loadSolution} title="依安裝順序載入參考解答（教學用）" data-testid="load-solution">
            示範解答
          </button>
        )}
      </div>

      <div className="hud-island topbar__center" data-hud-island="topbar-center">
        <div className="seg" role="group" aria-label="模式">
          <button className="hud-btn" aria-pressed={mode === 'guided'} onClick={() => setMode('guided')} data-testid="mode-guided">
            教學引導
          </button>
          <button className="hud-btn" aria-pressed={mode === 'exam'} onClick={() => setMode('exam')} data-testid="mode-exam">
            自由實戰
          </button>
        </div>
        <div className="seg" role="group" aria-label="規程">
          {RULE_IDS.map((id) => (
            <button
              key={id}
              className="hud-btn num"
              aria-pressed={ruleSet === id}
              onClick={() => setRuleSet(id)}
              title={RULE_SETS[id].label}
              data-testid={`rule-${id}`}
            >
              {id}
            </button>
          ))}
        </div>
        <button
          className="hud-btn hud-btn--outline"
          onClick={toggleColorMode}
          title={COLOR_MODES[colorMode].label}
          data-testid="color-toggle"
          data-color-mode={colorMode}
        >
          配色 <b>{colorMode === 'real' ? '實物' : 'BIM'}</b>
          <span className="kbd">C</span>
        </button>
        <span className="hud-divider" />
        <select
          className="hud-select"
          value={sceneId}
          onChange={(e) => pickScene(e.target.value as SceneId)}
          aria-label="場景"
          title={scene.names.zhTW}
          data-testid="scene-select"
        >
          {level.sceneIds.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      </div>

      <button className="hud-btn hud-btn--primary hud-island" onClick={submitLevel} data-testid="submit-btn" data-hud-island="submit">
        提交驗收
      </button>
    </div>
  );
}
