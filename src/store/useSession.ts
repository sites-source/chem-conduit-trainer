import { useStore } from 'zustand';
import { sessionStore, type SessionState } from './sessionStore';

/** React 綁定：UI／場景元件以 selector 訂閱 Store */
export function useSession<T>(selector: (s: SessionState) => T): T {
  return useStore(sessionStore, selector);
}
