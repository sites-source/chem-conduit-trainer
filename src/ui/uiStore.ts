/**
 * HUD 本地 UI 狀態（只存面板開合、表單輸入、Toast 佇列；不含業務資料）。
 * 會影響場景／檢核的狀態一律走 src/store（sessionStore）。
 *
 * 契約缺口（回報 Orchestrator）：sessionStore 尚無「目前選用管徑／零件」欄位，
 * 故 MaterialDock 的選取暫存於此（activeSize / activePartId）。
 */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { ConduitSizeId } from '../types';

export type DockTab = 'conduit' | 'ex' | 'support' | 'tray';
export type BendKind = 'bend90' | 'offset' | 'saddle3' | 'saddle4';
export type ToastTone = 'pass' | 'warn' | 'fail';

export interface Toast {
  id: number;
  tone: ToastTone;
  text: string;
}

export interface UiState {
  dockOpen: boolean;
  dockTab: DockTab;
  activeSize: ConduitSizeId | null;
  activePartId: string | null;
  bendKind: BendKind;
  angleDeg: number;
  /** Offset：偏移量 O；Saddle：與障礙物表面淨空 */
  offsetMm: number;
  saddleObstacleId: string | null;
  reportOpen: boolean;
  toasts: readonly Toast[];

  setDockOpen(open: boolean): void;
  setDockTab(tab: DockTab): void;
  pickConduit(size: ConduitSizeId): void;
  pickPart(id: string): void;
  setBendKind(kind: BendKind): void;
  setAngle(deg: number): void;
  setOffset(mm: number): void;
  setSaddleObstacle(id: string): void;
  setReportOpen(open: boolean): void;
  pushToast(text: string, tone?: ToastTone): void;
  dismissToast(id: number): void;
}

/** Toast 停留時間（§5.1：2.5 秒、不擋操作） */
export const TOAST_MS = 2500;

let toastSeq = 0;

export const uiStore = createStore<UiState>()((set, get) => ({
  dockOpen: true,
  dockTab: 'conduit',
  activeSize: null,
  activePartId: null,
  bendKind: 'offset',
  angleDeg: 30,
  offsetMm: 200,
  saddleObstacleId: null,
  reportOpen: false,
  toasts: [],

  setDockOpen: (dockOpen) => set({ dockOpen }),
  setDockTab: (dockTab) => set({ dockTab }),
  pickConduit: (activeSize) => set({ activeSize, activePartId: null }),
  pickPart: (activePartId) => set({ activePartId }),
  setBendKind: (bendKind) => set({ bendKind }),
  setAngle: (angleDeg) => set({ angleDeg }),
  setOffset: (offsetMm) => set({ offsetMm }),
  setSaddleObstacle: (saddleObstacleId) => set({ saddleObstacleId }),
  setReportOpen: (reportOpen) => set({ reportOpen }),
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
