/**
 * [QA / Verifier] E2E 共用工具（非規格檔，Playwright 不會直接執行）。
 * 只讀取 window.__SESSION_STORE__／__DEBUG_RENDERER_INFO__ 做斷言；不修改產品程式碼。
 */
import { expect, type Page } from '@playwright/test';

export interface ErrorLog {
  consoleErrors: string[];
  pageErrors: string[];
}

/** 收集 console.error 與 pageerror（每支測試必須在 goto 之前掛上） */
export function collectErrors(page: Page): ErrorLog {
  const log: ErrorLog = { consoleErrors: [], pageErrors: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') log.consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => log.pageErrors.push(e.message));
  return log;
}

export function expectNoErrors(log: ErrorLog): void {
  expect(log.pageErrors, 'pageerror').toEqual([]);
  expect(log.consoleErrors, 'console.error').toEqual([]);
}

/** 等待 RendererInfoProbe 回報 WebGL context 存在 */
export async function waitWebGL(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__DEBUG_RENDERER_INFO__?.webgl === true, null, { timeout: 30_000 });
}

/** 等待 n 個 requestAnimationFrame（讓 R3F 完成重繪、renderer.info 更新） */
export async function waitFrames(page: Page, n = 5): Promise<void> {
  await page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    n,
  );
}

/** 開啟關卡並等待 HUD 與 WebGL 就緒 */
export async function openLevel(page: Page, level: string, scene: string): Promise<void> {
  await page.goto(`/?level=${level}&scene=${scene}`);
  await expect(page.getByTestId('hud-topbar')).toBeVisible();
  await waitWebGL(page);
  await expect
    .poll(() => page.evaluate(() => ({ l: window.__SESSION_STORE__!.getState().levelId, s: window.__SESSION_STORE__!.getState().sceneId })))
    .toEqual({ l: level, s: scene });
}

/** 讀取 session store 中可序列化的視圖／關卡狀態（只做斷言） */
export function storeSnapshot(page: Page) {
  return page.evaluate(() => {
    const s = window.__SESSION_STORE__!.getState();
    return {
      levelId: s.levelId,
      sceneId: s.sceneId,
      mode: s.mode,
      ruleSet: s.ruleSet,
      entityCount: s.entities.length,
      entityUids: s.entities.map((e) => e.uid),
      submitted: s.submitted,
      issueCount: s.issues.length,
      toolMode: s.toolMode,
      axisLock: s.axisLock,
      colorMode: s.colorMode,
      showClearance: s.showClearance,
      showHumanScale: s.showHumanScale,
      bendPanelOpen: s.bendPanelOpen,
      viewPreset: s.viewPreset,
      placingPartId: s.placingPartId,
      selection: s.selection,
      cameraFocus: s.cameraFocus,
      pastLen: s.past.length,
      futureLen: s.future.length,
    };
  });
}

/** 讀 renderer.info 快照 */
export async function rendererInfo(page: Page) {
  const info = await page.evaluate(() => window.__DEBUG_RENDERER_INFO__);
  expect(info, '__DEBUG_RENDERER_INFO__ 未掛載').toBeTruthy();
  return info!;
}
