/**
 * T4-1 五區懸浮 HUD 骨架（§5.3）。根節點 pointer-events:none，
 * 只有各懸浮島可互動，3D 畫布維持 ≥ 85% 可視可操作。
 */
import { BendingPanel } from './BendingPanel';
import { BottomCapsule } from './BottomCapsule';
import { ExamReportDrawer } from './ExamReportDrawer';
import { MaterialDock } from './MaterialDock';
import { MissionGuide } from './MissionGuide';
import { ToastHost } from './ToastHost';
import { TopBar } from './TopBar';

export function HudLayout() {
  return (
    <div className="hud-root" data-testid="hud-root">
      <MissionGuide />
      <TopBar />
      <MaterialDock />
      <BendingPanel />
      <BottomCapsule />
      <ToastHost />
      <ExamReportDrawer />
    </div>
  );
}
