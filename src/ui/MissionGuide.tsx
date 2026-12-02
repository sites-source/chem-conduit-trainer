/**
 * T4-3 教學步驟進度：Step Pills＋步驟完成 2.5 秒微提示（不擋操作）。
 * 完成判定由 levelRuntime.stepProgress（比對參考解答實體）提供。
 */
import { useEffect, useMemo, useRef } from 'react';
import { stepProgress } from '../store/levelRuntime';
import { useSession } from '../store/useSession';
import type { LevelStep } from '../types';
import { useLevel } from './context';
import { uiStore } from './uiStore';

export interface StepProgress {
  steps: readonly LevelStep[];
  done: readonly boolean[];
  doneCount: number;
  /** 第一個未完成步驟的索引；全部完成時為 steps.length */
  current: number;
}

export function useStepProgress(): StepProgress {
  const level = useLevel();
  const entities = useSession((s) => s.entities);
  return useMemo(() => {
    let done: boolean[];
    try {
      done = stepProgress(level, entities);
    } catch {
      done = level.steps.map(() => false);
    }
    const current = done.findIndex((d) => !d);
    return {
      steps: level.steps,
      done,
      doneCount: done.filter(Boolean).length,
      current: current === -1 ? level.steps.length : current,
    };
  }, [level, entities]);
}

/** 頂部步驟膠囊（嵌入 TopBar 左島） */
export function StepPills({ progress }: { progress: StepProgress }) {
  const { steps, done, doneCount, current } = progress;
  return (
    <div className="steps" data-testid="step-pills" aria-label={`步驟進度 ${doneCount}/${steps.length}`}>
      {steps.map((st, i) => (
        <span
          key={st.id}
          className={`step-pill${done[i] ? ' is-done' : i === current ? ' is-current' : ''}`}
          title={`${i + 1}. ${st.title.zhTW}`}
          data-done={done[i] ? 'true' : 'false'}
        />
      ))}
      <span className="steps__count num" data-testid="step-count">
        {doneCount}/{steps.length}
      </span>
    </div>
  );
}

/** 監看步驟完成並發出 Toast（無畫面；教學模式才提示） */
export function MissionGuide() {
  const progress = useStepProgress();
  const mode = useSession((s) => s.mode);
  const levelId = useSession((s) => s.levelId);
  const prev = useRef<{ levelId: string | null; done: readonly boolean[] } | null>(null);

  useEffect(() => {
    const before = prev.current;
    prev.current = { levelId, done: progress.done };
    if (!before || before.levelId !== levelId || mode !== 'guided') return;
    progress.done.forEach((d, i) => {
      const step = progress.steps[i];
      if (d && !before.done[i] && step) {
        uiStore.getState().pushToast(`步驟 ${i + 1} 完成：${step.title.zhTW}`, 'pass');
      }
    });
  }, [progress, mode, levelId]);

  return null;
}
