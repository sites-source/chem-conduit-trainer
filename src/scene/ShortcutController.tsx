/**
 * [3D BIM Dev] T2-1 全域鍵盤唯一擁有者（計畫書 §6.3）。所有動作只呼叫 store action。
 * 1 前／2 後／3 左／4 右／5 上／6 下（再按一次同鍵或 0 回自由視角）、F 聚焦、X/Y/Z 鎖軸、Tab 組裝↔彎管、
 * B 彎管面板、H 淨空、P 1700mm 人模、C 配色、Ctrl+Z／Ctrl+Y（Ctrl+Shift+Z）復原重做、
 * R／Shift+R 旋轉放置預覽或選取零件 90°（Alt：15°）、Esc 取消放置／取消選取、Del／Backspace 刪除選取。
 */
import { useEffect } from 'react';
import { getScene } from '../data/scenes';
import { sessionStore, type ViewPreset } from '../store';
import { placementStore } from './placementState';
import type { SceneId, Vec3Mm } from '../types';

const VIEW_KEYS: Record<string, ViewPreset> = { '1': 'front', '2': 'back', '3': 'left', '4': 'right', '5': 'top', '6': 'bottom' };

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}

export function entityFocusPoint(uid: string): Vec3Mm | null {
  const e = sessionStore.getState().entities.find((x) => x.uid === uid);
  if (!e) return null;
  return e.type === 'part' ? e.positionMm : e.startMm;
}

export function ShortcutController({ sceneId }: { sceneId: SceneId }) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.defaultPrevented || isTyping(ev.target)) return;
      const st = sessionStore.getState();
      const k = ev.key;
      const lower = k.length === 1 ? k.toLowerCase() : k;
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod) {
        if (lower === 'z' && !ev.shiftKey) st.undo();
        else if (lower === 'y' || (lower === 'z' && ev.shiftKey)) st.redo();
        else return;
        ev.preventDefault();
        return;
      }
      const view = VIEW_KEYS[k];
      if (view) {
        st.setViewPreset(st.viewPreset === view ? 'free' : view);
        return;
      }
      switch (lower) {
        case '0':
          st.setViewPreset('free');
          break;
        case 'f': {
          const p = st.selection ? entityFocusPoint(st.selection) : null;
          if (p) st.focusCamera(p);
          else {
            const r = getScene(sceneId).roomMm;
            st.focusCamera({ x: r.w / 2, y: 2200, z: r.d / 2 });
          }
          break;
        }
        case 'x':
        case 'y':
        case 'z':
          st.setAxisLock(lower);
          break;
        case 'Tab':
          ev.preventDefault();
          st.toggleToolMode();
          break;
        case 'b':
          st.toggleBendPanel();
          break;
        case 'h':
          st.toggleClearance();
          break;
        case 'p':
          st.toggleHumanScale();
          break;
        case 'c':
          st.toggleColorMode();
          break;
        case 'r': {
          if (st.placingPartId) {
            placementStore.getState().rotate((ev.altKey ? 15 : 90) * (ev.shiftKey ? -1 : 1));
            ev.preventDefault();
            break;
          }
          const e = st.entities.find((x) => x.uid === st.selection);
          if (e && e.type === 'part') {
            const step = (ev.altKey ? 15 : 90) * (ev.shiftKey ? -1 : 1);
            st.updateEntity({ ...e, rotationDeg: { ...e.rotationDeg, y: (((e.rotationDeg.y + step) % 360) + 360) % 360 } });
            ev.preventDefault();
          }
          break;
        }
        case 'Escape':
          if (st.placingPartId) {
            st.setPlacingPart(null);
            placementStore.getState().reset();
          } else st.select(null);
          break;
        case 'Delete':
        case 'Backspace':
          if (st.selection) {
            st.removeEntity(st.selection);
            ev.preventDefault();
          }
          break;
        default:
          return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sceneId]);
  return null;
}
