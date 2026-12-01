/**
 * T4-1 頂部任務列（高 48px，§5.3-1）。
 * 左：關卡徽章＋步驟膠囊；中：教學／實戰、TW_CNS／JP_JIS、配色、場景；右：提交驗收。
 * 快捷鍵由 3D 端 ShortcutController 負責，這裡只顯示提示並直接呼叫 store action。
 */
import { SCENES } from '../data/scenes';
import { RULE_SETS } from '../data/rules';
import { COLOR_MODES } from '../data/palette';
import { useSession } from '../store/useSession';
import type { LevelId, RuleSetId, SceneId } from '../types';
import { SCENE_IDS, defaultLevelFor, useLevel, useSceneId } from './context';
import { StepPills, useStepProgress } from './MissionGuide';
import { LEVEL_IDS, getLevelMeta } from './placeholderLevels';
import { uiStore } from './uiStore';

const RULE_IDS: readonly RuleSetId[] = ['TW_CNS', 'JP_JIS'];
const levelLabel = (id: LevelId) => `LV.${id.slice(2)}`;

export function TopBar() {
  const mode = useSession((s) => s.mode);
  const ruleSet = useSession((s) => s.ruleSet);
  const colorMode = useSession((s) => s.colorMode);
  const setMode = useSession((s) => s.setMode);
  const setRuleSet = useSession((s) => s.setRuleSet);
  const toggleColorMode = useSession((s) => s.toggleColorMode);
  const loadLevel = useSession((s) => s.loadLevel);
  const setSubmitted = useSession((s) => s.setSubmitted);
  const sceneId = useSceneId();
  const level = useLevel();
  const progress = useStepProgress();
  const scene = SCENES[sceneId];
  const currentStep = progress.steps[progress.current];

  const pickLevel = (id: LevelId) => {
    const meta = getLevelMeta(id);
    const target = meta.sceneIds.includes(sceneId) ? sceneId : meta.sceneIds[0];
    if (target) loadLevel(id, target);
  };
  const pickScene = (id: SceneId) => {
    const lv = level.sceneIds.includes(id) ? level.id : defaultLevelFor(SCENES[id].zone);
    loadLevel(lv, id);
  };
  const submit = () => {
    setSubmitted(true);
    uiStore.getState().setReportOpen(true);
  };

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
          {LEVEL_IDS.map((id) => (
            <option key={id} value={id}>
              {levelLabel(id)}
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
          {SCENE_IDS.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      </div>

      <button className="hud-btn hud-btn--primary hud-island" onClick={submit} data-testid="submit-btn" data-hud-island="submit">
        提交驗收
      </button>
    </div>
  );
}
