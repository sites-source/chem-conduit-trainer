/**
 * [QA / Verifier] 計畫書 §8.3 01-smoke-catalog：
 * 首頁冒煙＋Catalog Inspector 逐一點選 EMT E19–E63、RSG G16–G54、密封接頭（SFT/SFG/SFD）、STH-1、
 * C 型鋼、QR 線槽與四種機台；全程 console.error === 0、pageerror === 0、WebGL 健康、textures === 0。
 */
import { expect, test } from '@playwright/test';
import { collectErrors, expectNoErrors, rendererInfo, waitFrames, waitWebGL } from './helpers';

const EMT = ['E19', 'E25', 'E31', 'E39', 'E51', 'E63'];
const RSG = ['G16', 'G22', 'G28', 'G36', 'G42', 'G54'];
const EX_PARTS = ['shimada-SFT-22H', 'shimada-SFG-22H', 'shimada-SFD-22H', 'shimada-STH-1'];
const SUPPORT_TRAY = ['negurosu-D1', 'negurosu-D2', 'negurosu-QR30', 'negurosu-QRPS1', 'negurosu-K10L', 'negurosu-25C22C'];
const EQUIPMENT = ['cds-dual-drum', 'vmb-rack-f23p2', 'lcp-nitto-700', 'tank-bund'];

test('home page boots: canvas, HUD, WebGL, zero textures, no errors', async ({ page }) => {
  const log = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('viewport').locator('canvas')).toBeVisible();
  await expect(page.getByTestId('hud-topbar')).toBeVisible();
  await waitWebGL(page);
  await waitFrames(page, 5);
  const info = await rendererInfo(page);
  expect(info.webgl).toBe(true);
  expect(info.textures).toBe(0);
  expect(info.calls).toBeGreaterThan(0);
  expectNoErrors(log);
});

test('top-bar level/scene switching across all scenes emits no errors', async ({ page }) => {
  const log = collectErrors(page);
  await page.goto('/?level=LV03&scene=EX-4200');
  await waitWebGL(page);
  const steps: [string, string][] = [
    ['scene-select', 'EX-3600'],
    ['level-select', 'LV01'], // EX → NX：區界牆 <Html> 標籤卸載
    ['scene-select', 'NX-3600'],
    ['level-select', 'LV02'],
    ['level-select', 'LV03'], // NX → EX
  ];
  for (const [testId, value] of steps) {
    await page.getByTestId(testId).selectOption(value);
    await waitFrames(page, 5);
    expect((await rendererInfo(page)).textures).toBe(0);
  }
  const s = await page.evaluate(() => [window.__SESSION_STORE__!.getState().levelId, window.__SESSION_STORE__!.getState().sceneId]);
  expect(s[0]).toBe('LV03');
  expectNoErrors(log);
});

test.describe('Catalog Inspector', () => {
  test('select every EMT/RSG conduit, seals, STH-1, C-channel, QR rack and equipment', async ({ page }) => {
    test.setTimeout(90_000);
    const log = collectErrors(page);
    await page.goto('/?view=inspector');
    await expect(page.getByTestId('catalog-inspector')).toBeVisible();
    await waitWebGL(page);

    const ids = [...EMT, ...RSG, ...EX_PARTS, ...SUPPORT_TRAY, ...EQUIPMENT];
    const visited: { id: string; calls: number; triangles: number }[] = [];
    for (const id of ids) {
      const btn = page.getByTestId(`inspector-item-${id}`);
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      // 選取狀態：清單高亮＋資訊卡切換
      await expect(btn).toHaveClass(/bg-cyan-50/);
      await expect(page.getByTestId('inspector-info')).toBeVisible();
      await waitFrames(page, 3);
      const info = await rendererInfo(page);
      expect(info.webgl, `${id}: WebGL context`).toBe(true);
      expect(info.textures, `${id}: textures`).toBe(0);
      expect(info.triangles, `${id}: geometry rendered`).toBeGreaterThan(0);
      expect(Number.isFinite(info.triangles) && Number.isFinite(info.calls)).toBe(true);
      visited.push({ id, calls: info.calls, triangles: info.triangles });
    }
    // 資訊卡顯示品番／尺寸（抽查）
    await page.getByTestId('inspector-item-G54').click();
    await expect(page.getByTestId('inspector-info')).toContainText('G54');
    await expect(page.getByTestId('inspector-info')).toContainText('59.6');
    await page.getByTestId('inspector-item-shimada-STH-1').click();
    await expect(page.getByTestId('inspector-info')).toContainText('STH-1');

    // WebGL context 未遺失
    const lost = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="inspector-canvas"] canvas') as HTMLCanvasElement | null;
      const gl = c?.getContext('webgl2') ?? c?.getContext('webgl');
      return gl ? gl.isContextLost() : true;
    });
    expect(lost).toBe(false);

    test.info().annotations.push({ type: 'inspector-render', description: JSON.stringify(visited) });
    expect(visited).toHaveLength(ids.length);
    expectNoErrors(log);
  });

  test('deep link ?item= opens the requested item', async ({ page }) => {
    const log = collectErrors(page);
    await page.goto('/?view=inspector&item=E63');
    await expect(page.getByTestId('inspector-item-E63')).toHaveClass(/bg-cyan-50/);
    await expect(page.getByTestId('inspector-info')).toContainText('E63');
    await waitWebGL(page);
    expect((await rendererInfo(page)).textures).toBe(0);
    expectNoErrors(log);
  });
});
