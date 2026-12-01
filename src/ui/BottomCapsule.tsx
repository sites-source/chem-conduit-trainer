/**
 * T4-1 底部快捷鍵工具膠囊（Full Pill，§5.3-4）。
 * 組裝／彎管 (Tab)、X/Y/Z 鎖軸、淨空 (H)、人體比例尺 (P)、六視圖 (1–6)、彎管面板 (B)、Undo/Redo。
 * 按鈕直接呼叫 store action；鍵盤由 ShortcutController 處理，這裡不掛全域監聽。
 */
import { useSession } from '../store/useSession';
import type { AxisLock, ViewPreset } from '../store';

/** 1–6 對應 ViewPreset（與 ShortcutController 約定同序） */
const VIEWS: readonly { key: string; view: ViewPreset; label: string }[] = [
  { key: '1', view: 'front', label: '前視' },
  { key: '2', view: 'back', label: '後視' },
  { key: '3', view: 'left', label: '左視' },
  { key: '4', view: 'right', label: '右視' },
  { key: '5', view: 'top', label: '俯視' },
  { key: '6', view: 'bottom', label: '仰視' },
];
const AXES: readonly Exclude<AxisLock, 'none'>[] = ['x', 'y', 'z'];

export function BottomCapsule() {
  const toolMode = useSession((s) => s.toolMode);
  const axisLock = useSession((s) => s.axisLock);
  const showClearance = useSession((s) => s.showClearance);
  const showHumanScale = useSession((s) => s.showHumanScale);
  const viewPreset = useSession((s) => s.viewPreset);
  const bendPanelOpen = useSession((s) => s.bendPanelOpen);
  const canUndo = useSession((s) => s.past.length > 0);
  const canRedo = useSession((s) => s.future.length > 0);
  const setToolMode = useSession((s) => s.setToolMode);
  const setAxisLock = useSession((s) => s.setAxisLock);
  const toggleClearance = useSession((s) => s.toggleClearance);
  const toggleHumanScale = useSession((s) => s.toggleHumanScale);
  const setViewPreset = useSession((s) => s.setViewPreset);
  const toggleBendPanel = useSession((s) => s.toggleBendPanel);
  const undo = useSession((s) => s.undo);
  const redo = useSession((s) => s.redo);

  return (
    <div className="hud-island capsule" data-testid="hud-capsule" data-hud-island="capsule">
      <div className="seg" role="group" aria-label="工具模式">
        <button className="hud-btn" aria-pressed={toolMode === 'assemble'} onClick={() => setToolMode('assemble')} title="組裝／彎管切換（Tab）" data-testid="tool-assemble">
          組裝
        </button>
        <button className="hud-btn" aria-pressed={toolMode === 'bend'} onClick={() => setToolMode('bend')} data-testid="tool-bend">
          彎管
        </button>
      </div>
      <span className="kbd">Tab</span>
      <span className="hud-divider" />

      {AXES.map((ax) => (
        <button
          key={ax}
          className="hud-btn hud-btn--icon num"
          aria-pressed={axisLock === ax}
          onClick={() => setAxisLock(ax)}
          title={`鎖定 ${ax.toUpperCase()} 軸（${ax.toUpperCase()}）`}
          data-testid={`axis-${ax}`}
        >
          {ax.toUpperCase()}
        </button>
      ))}
      <span className="hud-divider" />

      <button className="hud-btn" aria-pressed={showClearance} onClick={toggleClearance} data-testid="toggle-clearance">
        淨空 <span className="kbd">H</span>
      </button>
      <button className="hud-btn" aria-pressed={showHumanScale} onClick={toggleHumanScale} title="1700mm 人體比例尺（P）" data-testid="toggle-human">
        人模
      </button>
      <span className="hud-divider" />

      {VIEWS.map((v) => (
        <button
          key={v.view}
          className="hud-btn hud-btn--icon num"
          aria-pressed={viewPreset === v.view}
          onClick={() => setViewPreset(v.view)}
          title={`${v.label}（${v.key}）`}
          data-testid={`view-${v.view}`}
        >
          {v.key}
        </button>
      ))}
      <button
        className="hud-btn"
        aria-pressed={viewPreset === 'free'}
        onClick={() => setViewPreset('free')}
        title="自由 3D 視角"
        data-testid="view-free"
      >
        3D
      </button>
      <span className="hud-divider" />

      <button className="hud-btn" aria-pressed={bendPanelOpen} onClick={toggleBendPanel} data-testid="toggle-bend-panel">
        彎管 <span className="kbd">B</span>
      </button>
      <span className="hud-divider" />

      <button className="hud-btn hud-btn--icon" disabled={!canUndo} onClick={undo} title="復原（Ctrl+Z）" aria-label="復原" data-testid="undo">
        ↶
      </button>
      <button className="hud-btn hud-btn--icon" disabled={!canRedo} onClick={redo} title="重做（Ctrl+Y）" aria-label="重做" data-testid="redo">
        ↷
      </button>
    </div>
  );
}
