import { expect, test } from '@playwright/test';

/** Wave 1 放行：空場景可啟動 WebGL，零 console error、零貼圖 */
test('boot: WebGL canvas starts without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByTestId('app-root').locator('canvas')).toBeVisible();
  await page.waitForFunction(() => window.__DEBUG_RENDERER_INFO__?.webgl === true);

  const info = await page.evaluate(() => window.__DEBUG_RENDERER_INFO__);
  expect(info?.textures).toBe(0);
  expect(errors).toEqual([]);
});
