/**
 * [3D BIM Dev] 放置預覽的本地狀態（不進 undo、不屬於 session 契約）：預覽繞 Y 旋轉角。
 * ShortcutController 的 R／Shift+R（Alt：15°）在放置模式下改寫此值。
 */
import { createStore } from 'zustand/vanilla';

export interface PlacementState {
  rotYDeg: number;
  rotate(stepDeg: number): void;
  reset(): void;
}

export const placementStore = createStore<PlacementState>()((set) => ({
  rotYDeg: 0,
  rotate: (step) => set((st) => ({ rotYDeg: (((st.rotYDeg + step) % 360) + 360) % 360 })),
  reset: () => set({ rotYDeg: 0 }),
}));
