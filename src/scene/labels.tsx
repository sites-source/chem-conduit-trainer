/**
 * [3D BIM Dev] 3D 標籤 DOM 疊層（取代 drei <Html>，QA BUG-01）。
 * drei <Html> 每個標籤各自建立一個 React root，於 React 19 render 期間同步卸載會丟 removeChild 錯誤。
 * 這裡改為：Canvas 內 <Label3D> 只把「純資料」登記到 store（effect 中），
 * Canvas 外的單一 <LabelOverlay> 以一般 DOM 繪製，<LabelProjector> 每幀投影並直接改 transform。
 * 零貼圖：純 DOM 文字。
 */
import { useEffect, useRef } from 'react';
import type { Object3D } from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { Vector3 } from 'three';

export interface LabelData {
  /** 父層局部座標（three unit）；投影時取 anchor 的世界座標，所以會跟隨父 group 變換 */
  pos: readonly [number, number, number];
  text: string;
  color?: string;
  borderColor?: string;
  mono?: boolean;
  /** 額外向上位移（px，堆疊用） */
  dyPx?: number;
}

interface LabelState {
  labels: Readonly<Record<string, LabelData>>;
  put(id: string, d: LabelData): void;
  drop(id: string): void;
}

export const labelStore = createStore<LabelState>()((set) => ({
  labels: {},
  put: (id, d) => set((st) => ({ labels: { ...st.labels, [id]: d } })),
  drop: (id) =>
    set((st) => {
      if (!(id in st.labels)) return {};
      const next = { ...st.labels };
      delete next[id];
      return { labels: next };
    }),
}));

/** 疊層元素登記（投影器直接改 style，不經 React render） */
const elements = new Map<string, HTMLDivElement>();
/** 標籤錨點（Canvas 內 object3D） */
const anchors = new Map<string, Object3D>();

let seq = 0;

/** Canvas 內使用：登記一個標籤（卸載時移除）。不建立任何 React root。 */
export function Label3D(props: LabelData & { id?: string }) {
  const idRef = useRef(props.id ?? `lbl${++seq}`);
  const { pos, text, color, borderColor, mono, dyPx } = props;
  const key = JSON.stringify([pos, text, color, borderColor, mono, dyPx]);
  useEffect(() => {
    labelStore.getState().put(idRef.current, { pos, text, color, borderColor, mono, dyPx });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    const id = idRef.current;
    return () => {
      anchors.delete(id);
      labelStore.getState().drop(id);
    };
  }, []);
  return (
    <object3D
      position={pos as [number, number, number]}
      ref={(o) => {
        if (o) anchors.set(idRef.current, o);
      }}
    />
  );
}

const tmp = new Vector3();

/** Canvas 內使用：每幀把標籤投影到螢幕座標 */
export function LabelProjector() {
  const camera = useThree((st) => st.camera);
  const size = useThree((st) => st.size);
  useFrame(() => {
    const labels = labelStore.getState().labels;
    for (const [id, el] of elements) {
      const d = labels[id];
      const a = anchors.get(id);
      if (!d || !a) continue;
      a.getWorldPosition(tmp).project(camera);
      const behind = tmp.z > 1 || tmp.z < -1;
      if (behind) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = '';
      const x = (tmp.x * 0.5 + 0.5) * size.width;
      const y = (-tmp.y * 0.5 + 0.5) * size.height - (d.dyPx ?? 0);
      el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  });
  return null;
}

/** Canvas 外使用（與 Canvas 同一個 position:relative 容器內）：單一 DOM 疊層 */
export function LabelOverlay() {
  const labels = useStore(labelStore, (st) => st.labels);
  // 疊層卸載時清空，避免跨頁殘留
  useEffect(() => () => elements.clear(), []);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 5 }}>
      {Object.entries(labels).map(([id, d]) => (
        <div
          key={id}
          ref={(el) => {
            if (el) elements.set(id, el);
            else elements.delete(id);
          }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: 'translate(-9999px, -9999px)',
            font: `600 11px/1.25 ${d.mono ? 'ui-monospace, "JetBrains Mono", monospace' : 'Inter, "Noto Sans TC", system-ui, sans-serif'}`,
            fontVariantNumeric: 'tabular-nums',
            color: d.color ?? '#334155',
            background: 'rgba(255,255,255,0.92)',
            border: `1px solid ${d.borderColor ?? d.color ?? '#CBD5E1'}`,
            borderRadius: 4,
            padding: '2px 6px',
            whiteSpace: 'nowrap',
          }}
        >
          {d.text}
        </div>
      ))}
    </div>
  );
}
