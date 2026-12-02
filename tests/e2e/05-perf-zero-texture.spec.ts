/**
 * [QA / Verifier] 計畫書 §8.3 05-perf-zero-texture：
 * LV.01～LV.03 各一場景，載入參考解答（示範解答）並經數幀後讀 window.__DEBUG_RENDERER_INFO__：
 * textures === 0、calls ≤ 120、triangles ≤ 80,000。另量測「提交後」（含碰撞／驗收標記）與「BIM 配色＋人模」狀態。
 */
import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../../src/data/levels';
import type { LevelConfig, LevelId } from '../../src/types';
import { collectErrors, expectNoErrors, openLevel, rendererInfo, storeSnapshot, waitFrames } from './helpers';

const BUDGET = { calls: 120, triangles: 80_000 } as const;
const CASES: { level: LevelId; scene: string }[] = [
  { level: 'LV01', scene: 'NX-4200' },
  { level: 'LV02', scene: 'NX-3600' },
  { level: 'LV03', scene: 'EX-4200' },
];

async function measure(page: Page, label: string) {
  await waitFrames(page, 10);
  const info = await rendererInfo(page);
  test.info().annotations.push({ type: 'perf', description: `${label}: textures=${info.textures} calls=${info.calls} triangles=${info.triangles} geometries=${info.geometries}` });
  // 主控台也印出，便於 QA 報告彙整
  console.log(`[perf] ${label} textures=${info.textures} calls=${info.calls} triangles=${info.triangles} geometries=${info.geometries}`);
  expect(info.webgl, `${label}: webgl`).toBe(true);
  expect(info.textures, `${label}: textures`).toBe(0);
  expect(info.calls, `${label}: draw calls`).toBeLessThanOrEqual(BUDGET.calls);
  expect(info.triangles, `${label}: triangles`).toBeLessThanOrEqual(BUDGET.triangles);
  expect(info.calls).toBeGreaterThan(0);
  return info;
}

for (const c of CASES) {
  test(`${c.level} ${c.scene}: reference solution within budget, zero textures`, async ({ page }) => {
    const log = collectErrors(page);
    const level = LEVELS[c.level] as LevelConfig;
    await openLevel(page, c.level, c.scene);
    await measure(page, `${c.level} ${c.scene} empty (guided)`);

    await page.getByTestId('load-solution').click();
    await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(level.solution.length);
    await measure(page, `${c.level} ${c.scene} solution (guided)`);

    // 提交後（驗收標記）
    await page.getByTestId('submit-btn').click();
    await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');
    await measure(page, `${c.level} ${c.scene} solution submitted`);

    // 最重狀態：BIM 配色＋人模＋淨空開啟
    await page.getByTestId('report-close').click();
    await page.keyboard.press('c');
    await page.keyboard.press('p');
    await expect.poll(async () => (await storeSnapshot(page)).showHumanScale).toBe(true);
    await measure(page, `${c.level} ${c.scene} solution + BIM colors + human scale`);

    // 實戰模式（無鬼影）
    await page.getByTestId('mode-exam').click();
    await measure(page, `${c.level} ${c.scene} solution (exam)`);
    expectNoErrors(log);
  });
}
