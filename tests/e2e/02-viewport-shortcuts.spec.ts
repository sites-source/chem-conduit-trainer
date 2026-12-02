/**
 * [QA / Verifier] 計畫書 §8.3 02-viewport-shortcuts：
 * 右鍵拖曳 Orbit／滾輪縮放改變畫面；1–6 正交視角、Tab、B、H、P、C、X/Y/Z、Ctrl+Z/Ctrl+Y 生效，
 * 且底部膠囊／頂部列的 aria-pressed 與 store 狀態同步。
 */
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, expectNoErrors, openLevel, storeSnapshot, waitFrames } from './helpers';

/** 畫布中央附近（避開左側材料欄與右側彎管面板） */
async function canvasCenter(page: Page) {
  const box = (await page.getByTestId('viewport').locator('canvas').boundingBox())!;
  return { x: box.x + box.width * 0.5, y: box.y + box.height * 0.55 };
}

async function canvasShot(page: Page): Promise<Buffer> {
  await waitFrames(page, 4);
  return page.getByTestId('viewport').locator('canvas').screenshot();
}

test.beforeEach(async ({ page }) => {
  await openLevel(page, 'LV01', 'NX-4200');
  await waitFrames(page, 5);
});

test('mouse: right-drag orbit and wheel zoom change the rendered view', async ({ page }) => {
  const log = collectErrors(page);
  await page.reload();
  await expect(page.getByTestId('hud-topbar')).toBeVisible();
  await page.waitForFunction(() => window.__DEBUG_RENDERER_INFO__?.webgl === true);

  const c = await canvasCenter(page);
  const before = await canvasShot(page);
  const stable = await canvasShot(page);
  // 前提：靜止時畫面穩定（否則下列差異判斷無意義）
  expect(stable.equals(before), 'idle frames should be identical').toBe(true);

  // 右鍵拖曳 → 旋轉
  await page.mouse.move(c.x, c.y);
  await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 10; i++) await page.mouse.move(c.x + i * 20, c.y + i * 4);
  await page.mouse.up({ button: 'right' });
  const orbited = await canvasShot(page);
  expect(orbited.equals(before), 'orbit drag should change the view').toBe(false);

  // 滾輪 → 縮放
  await page.mouse.move(c.x, c.y);
  await page.mouse.wheel(0, -600);
  const zoomed = await canvasShot(page);
  expect(zoomed.equals(orbited), 'wheel zoom should change the view').toBe(false);

  // 左鍵拖曳保留給點選，不應進入正交視角或改變工具狀態
  const s = await storeSnapshot(page);
  expect(s.viewPreset).toBe('free');
  expectNoErrors(log);
});

test('keys 1–6 select orthographic presets; same key / 0 returns to free; capsule in sync', async ({ page }) => {
  const log = collectErrors(page);
  const presets = ['front', 'back', 'left', 'right', 'top', 'bottom'] as const;
  let prev = await canvasShot(page);
  for (const [i, v] of presets.entries()) {
    await page.keyboard.press(String(i + 1));
    await expect.poll(async () => (await storeSnapshot(page)).viewPreset).toBe(v);
    await expect(page.getByTestId(`view-${v}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('view-free')).toHaveAttribute('aria-pressed', 'false');
    const shot = await canvasShot(page);
    expect(shot.equals(prev), `view ${v} should render differently`).toBe(false);
    prev = shot;
  }
  // 同鍵再按 → 自由視角
  await page.keyboard.press('6');
  await expect.poll(async () => (await storeSnapshot(page)).viewPreset).toBe('free');
  await expect(page.getByTestId('view-free')).toHaveAttribute('aria-pressed', 'true');
  // 0 → 自由視角
  await page.keyboard.press('5');
  await expect.poll(async () => (await storeSnapshot(page)).viewPreset).toBe('top');
  await page.keyboard.press('0');
  await expect.poll(async () => (await storeSnapshot(page)).viewPreset).toBe('free');
  // 反向：點按鈕 → store
  await page.getByTestId('view-left').click();
  await expect.poll(async () => (await storeSnapshot(page)).viewPreset).toBe('left');
  expectNoErrors(log);
});

test('Tab / B / H / P / C toggle store state and HUD stays in sync', async ({ page }) => {
  const log = collectErrors(page);
  const s0 = await storeSnapshot(page);
  expect(s0).toMatchObject({ toolMode: 'assemble', bendPanelOpen: true, showClearance: true, showHumanScale: false, colorMode: 'real' });

  // Tab：組裝 ↔ 彎管
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await storeSnapshot(page)).toolMode).toBe('bend');
  await expect(page.getByTestId('tool-bend')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('tool-assemble')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await storeSnapshot(page)).toolMode).toBe('assemble');
  await expect(page.getByTestId('tool-assemble')).toHaveAttribute('aria-pressed', 'true');

  // B：彎管面板
  await expect(page.getByTestId('bending-panel')).toBeVisible();
  await page.keyboard.press('b');
  await expect.poll(async () => (await storeSnapshot(page)).bendPanelOpen).toBe(false);
  await expect(page.getByTestId('bending-panel')).toHaveCount(0);
  await expect(page.getByTestId('toggle-bend-panel')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('b');
  await expect(page.getByTestId('bending-panel')).toBeVisible();
  await expect(page.getByTestId('toggle-bend-panel')).toHaveAttribute('aria-pressed', 'true');

  // H：淨空（畫面也應改變）
  const withClr = await canvasShot(page);
  await page.keyboard.press('h');
  await expect.poll(async () => (await storeSnapshot(page)).showClearance).toBe(false);
  await expect(page.getByTestId('toggle-clearance')).toHaveAttribute('aria-pressed', 'false');
  expect((await canvasShot(page)).equals(withClr), 'clearance toggle should change render').toBe(false);
  await page.keyboard.press('h');
  await expect(page.getByTestId('toggle-clearance')).toHaveAttribute('aria-pressed', 'true');

  // P：1700 mm 人模（含 DOM 標籤）
  await page.keyboard.press('p');
  await expect.poll(async () => (await storeSnapshot(page)).showHumanScale).toBe(true);
  await expect(page.getByTestId('toggle-human')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('1700 mm', { exact: true })).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByTestId('toggle-human')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('1700 mm', { exact: true })).toHaveCount(0);

  // C：配色模式
  await page.keyboard.press('c');
  await expect.poll(async () => (await storeSnapshot(page)).colorMode).toBe('bim');
  await expect(page.getByTestId('color-toggle')).toHaveAttribute('data-color-mode', 'bim');
  await expect(page.getByTestId('color-toggle')).toContainText('BIM');
  await page.keyboard.press('c');
  await expect(page.getByTestId('color-toggle')).toHaveAttribute('data-color-mode', 'real');

  // 反向：按鈕 → store
  await page.getByTestId('toggle-human').click();
  await expect.poll(async () => (await storeSnapshot(page)).showHumanScale).toBe(true);
  await page.getByTestId('tool-bend').click();
  await expect.poll(async () => (await storeSnapshot(page)).toolMode).toBe('bend');
  expectNoErrors(log);
});

test('X / Y / Z axis lock toggles and syncs with capsule buttons', async ({ page }) => {
  const log = collectErrors(page);
  for (const ax of ['x', 'y', 'z'] as const) {
    await page.keyboard.press(ax);
    await expect.poll(async () => (await storeSnapshot(page)).axisLock).toBe(ax);
    for (const o of ['x', 'y', 'z']) {
      await expect(page.getByTestId(`axis-${o}`)).toHaveAttribute('aria-pressed', o === ax ? 'true' : 'false');
    }
  }
  // 同鍵再按 → 解除
  await page.keyboard.press('z');
  await expect.poll(async () => (await storeSnapshot(page)).axisLock).toBe('none');
  await expect(page.getByTestId('axis-z')).toHaveAttribute('aria-pressed', 'false');
  expectNoErrors(log);
});

test('dock card + canvas click places a part; Ctrl+Z / Ctrl+Y undo/redo it; buttons in sync', async ({ page }) => {
  const log = collectErrors(page);
  await expect(page.getByTestId('undo')).toBeDisabled();
  await expect(page.getByTestId('redo')).toBeDisabled();

  // 材料欄 → 支撐分頁 → 點 C 型鋼卡片進入放置模式
  await page.getByTestId('dock-tab-support').click();
  const card = page.getByTestId('part-negurosu-D1');
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await storeSnapshot(page)).placingPartId).toBe('negurosu-D1');

  // 移動滑鼠到畫布（讓預覽取得錨點），再左鍵點擊放置
  const c = await canvasCenter(page);
  await page.mouse.move(c.x - 40, c.y + 40);
  await waitFrames(page, 3);
  await page.mouse.move(c.x, c.y + 60);
  await waitFrames(page, 3);
  await page.mouse.click(c.x, c.y + 60);
  await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(1);
  const placed = (await storeSnapshot(page)).entityUids[0]!;
  await expect(page.getByTestId('undo')).toBeEnabled();

  // Esc 結束放置模式
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await storeSnapshot(page)).placingPartId).toBe(null);
  await expect(card).toHaveAttribute('aria-pressed', 'false');

  // Ctrl+Z → 移除；Ctrl+Y → 復原
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(0);
  await expect(page.getByTestId('undo')).toBeDisabled();
  await expect(page.getByTestId('redo')).toBeEnabled();
  await page.keyboard.press('Control+y');
  await expect.poll(async () => (await storeSnapshot(page)).entityUids).toEqual([placed]);
  await expect(page.getByTestId('redo')).toBeDisabled();
  // Ctrl+Shift+Z 也是重做
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+Shift+z');
  await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(1);
  // HUD 按鈕 ↶ ↷ 與鍵盤一致
  await page.getByTestId('undo').click();
  await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(0);
  await page.getByTestId('redo').click();
  await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(1);
  expectNoErrors(log);
});
