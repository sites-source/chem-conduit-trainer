/**
 * HUD 本地 UI 狀態（只存面板開合、表單輸入、Toast 佇列、最近一次驗收結果的顯示資料）。
 * 會影響場景／檢核的狀態（activeSize、placingPartId、activeRunUid、issues…）一律在 sessionStore。
 */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Dir3 } from '../types';

export type DockTab = 'conduit' | 'ex' | 'support' | 'tray';
export type BendKind = 'bend90' | 'offset' | 'saddle3' | 'saddle4';
export type ToastTone = 'pass' | 'warn' | 'fail';

export interface Toast {
  id: number;
  tone: ToastTone;
  text: string;
}

/** evaluateLevel 的顯示摘要（issues 本體在 sessionStore） */
export interface ResultSummary {
  score: number;
  passed: boolean;
  connected: boolean;
}

export interface UiState {
  dockOpen: boolean;
  dockTab: DockTab;
  // ── 彎管計算器（組裝模式） ──
  bendKind: BendKind;
  angleDeg: number;
  /** Offset：偏移量 O；Saddle：與障礙物表面淨空 */
  offsetMm: number;
  saddleObstacleId: string | null;
  // ── 佈管編輯器（彎管模式） ──
  straightMm: number;
  runOffsetMm: number;
  offsetDir: Dir3 | null;
  /** null＝沿用關卡 rackSide */
  rackSide: 'top' | 'bottom' | null;
  // ── 驗收 ──
  reportOpen: boolean;
  lastResult: ResultSummary | null;
  toasts: readonly Toast[];

  setDockOpen(open: boolean): void;
  setDockTab(tab: DockTab): void;
  setBendKind(kind: BendKind): void;
  setAngle(deg: number): void;
  setOffset(mm: number): void;
  setSaddleObstacle(id: string): void;
  setStraight(mm: number): void;
  setRunOffset(mm: number): void;
  setOffsetDir(d: Dir3 | null): void;
  setRackSide(side: 'top' | 'bottom' | null): void;
  setReportOpen(open: boolean): void;
  setLastResult(r: ResultSummary | null): void;
  pushToast(text: string, tone?: ToastTone): void;
  dismissToast(id: number): void;
}

/** Toast 停留時間（§5.1：2.5 秒、不擋操作） */
export const TOAST_MS = 2500;

let toastSeq = 0;

export const uiStore = createStore<UiState>()((set, get) => ({
  dockOpen: true,
  dockTab: 'conduit',
  bendKind: 'offset',
  angleDeg: 30,
  offsetMm: 200,
  saddleObstacleId: null,
  straightMm: 300,
  runOffsetMm: 300,
  offsetDir: null,
  rackSide: null,
  reportOpen: false,
  lastResult: null,
  toasts: [],

  setDockOpen: (dockOpen) => set({ dockOpen }),
  setDockTab: (dockTab) => set({ dockTab }),
  setBendKind: (bendKind) => set({ bendKind }),
  setAngle: (angleDeg) => set({ angleDeg }),
  setOffset: (offsetMm) => set({ offsetMm }),
  setSaddleObstacle: (saddleObstacleId) => set({ saddleObstacleId }),
  setStraight: (straightMm) => set({ straightMm }),
  setRunOffset: (runOffsetMm) => set({ runOffsetMm }),
  setOffsetDir: (offsetDir) => set({ offsetDir }),
  setRackSide: (rackSide) => set({ rackSide }),
  setReportOpen: (reportOpen) => set({ reportOpen }),
  setLastResult: (lastResult) => set({ lastResult }),
  pushToast: (text, tone = 'pass') => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, tone, text }].slice(-3) }));
    setTimeout(() => get().dismissToast(id), TOAST_MS);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function useUi<T>(selector: (s: UiState) => T): T {
  return useStore(uiStore, selector);
}
