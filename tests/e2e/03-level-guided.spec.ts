/**
 * [QA / Verifier] 計畫書 §8.3 03-level-guided：教學引導模式
 * LV.01（NX-4200）：鬼影顯示、步驟膠囊逐步推進、眉角提示卡、提交 → PASS 100。
 * LV.02（NX-3600，經頂部列 UI 切換關卡／場景）：示範解答 → 提交 → PASS 100。
 */
import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../../src/data/levels';
import type { LevelConfig, PlacedEntity } from '../../src/types';
import { collectErrors, expectNoErrors, openLevel, rendererInfo, storeSnapshot, waitFrames } from './helpers';

const LV01 = LEVELS.LV01 as LevelConfig;
const LV02 = LEVELS.LV02 as LevelConfig;

/** 以 levelRuntime.ghostEntities 讀出目前鬼影 uid（關卡設定由測試端傳入） */
function ghostUids(page: Page, level: LevelConfig) {
  return page.evaluate((lv) => {
    const st = window.__SESSION_STORE__!.getState();
    return window.__LEVEL_RUNTIME__!.ghostEntities(lv, st.entities).map((e) => e.uid);
  }, level as unknown as LevelConfig);
}

async function addEntities(page: Page, entities: readonly PlacedEntity[]) {
  await page.evaluate((list) => {
    const st = window.__SESSION_STORE__!.getState();
    for (const e of list) if (!st.entities.some((x) => x.uid === e.uid)) window.__SESSION_STORE__!.getState().addEntity(e);
  }, entities as PlacedEntity[]);
}

async function expectPassed100(page: Page) {
  await page.getByTestId('submit-btn').click();
  const drawer = page.getByTestId('report-drawer');
  await expect(drawer).toHaveAttribute('data-open', 'true');
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');
  await expect(page.getByTestId('report-verdict')).toContainText('PASS');
  await expect(page.getByTestId('score-ring')).toHaveAttribute('aria-label', '分數 100');
  await expect(drawer.locator('[data-testid="report-issue"][data-severity="fail"]')).toHaveCount(0);
  const s = await storeSnapshot(page);
  expect(s.submitted).toBe(true);
}

test('LV01 guided (NX-4200): ghosts, step pills advance step by step, tip card, submit → PASS 100', async ({ page }) => {
  const log = collectErrors(page);
  await openLevel(page, 'LV01', 'NX-4200');
  const total = LV01.steps.length;
  expect((await storeSnapshot(page)).mode).toBe('guided');
  await expect(page.getByTestId('mode-guided')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('step-count')).toHaveText(`0/${total}`);
  await expect(page.getByTestId('step-pills').locator('.step-pill')).toHaveCount(total);
  await expect(page.getByTestId('step-pills').locator('.step-pill.is-current')).toHaveCount(1);

  // 鬼影：第 1 步的參考實體；並確認實際有渲染（教學模式三角形數 > 實戰模式）
  expect(await ghostUids(page, LV01)).toEqual([...LV01.steps[0]!.solutionUids]);
  await waitFrames(page, 5);
  const guidedTris = (await rendererInfo(page)).triangles;
  await page.getByTestId('mode-exam').click();
  await waitFrames(page, 5);
  const examTris = (await rendererInfo(page)).triangles;
  expect(guidedTris, 'ghost layer adds triangles in guided mode').toBeGreaterThan(examTris);
  await expect(page.getByTestId('step-pills')).toHaveCount(0);
  await page.getByTestId('mode-guided').click();
  await expect(page.getByTestId('step-pills')).toBeVisible();

  // 提示卡：顯示目前步驟眉角
  const tip = page.getByTestId('field-tip');
  await expect(tip).toBeVisible();
  await expect(tip).toContainText(LV01.steps[0]!.tip!);

  // 逐步加入參考解答（依解答安裝順序，每步只加該步實體）
  for (const [i, step] of LV01.steps.entries()) {
    const uids = new Set(step.solutionUids);
    await addEntities(page, LV01.solution.filter((e) => uids.has(e.uid)));
    await expect(page.getByTestId('step-count')).toHaveText(`${i + 1}/${total}`);
    await expect(page.getByTestId('step-pills').locator('.step-pill').nth(i)).toHaveAttribute('data-done', 'true');
    const next = LV01.steps[i + 1];
    if (next) {
      await expect(page.getByTestId('hud-topbar')).toContainText(`步驟 ${i + 2}：${next.title.zhTW}`);
      expect(await ghostUids(page, LV01)).toEqual([...next.solutionUids]);
      if (next.tip) await expect(tip).toContainText(next.tip);
    }
  }
  await expect(page.getByTestId('hud-topbar')).toContainText('全部步驟完成');
  expect(await ghostUids(page, LV01)).toEqual([]);
  // 步驟完成 Toast
  await expect(page.getByText(`步驟 ${total} 完成`, { exact: false })).toBeVisible();

  await expectPassed100(page);
  await expect(page.getByTestId('report-title')).toContainText('過關');
  expectNoErrors(log);
});

test('LV01 guided: 示範解答 button completes all steps', async ({ page }) => {
  const log = collectErrors(page);
  await openLevel(page, 'LV01', 'NX-4200');
  await page.getByTestId('load-solution').click();
  await expect(page.getByTestId('step-count')).toHaveText(`${LV01.steps.length}/${LV01.steps.length}`);
  expect((await storeSnapshot(page)).entityCount).toBe(LV01.solution.length);
  await expectPassed100(page);
  expectNoErrors(log);
});

test('LV02 guided in NX-3600 (switched via top bar): 示範解答 → submit → PASS 100', async ({ page }) => {
  const log = collectErrors(page);
  await openLevel(page, 'LV01', 'NX-4200');
  await page.getByTestId('level-select').selectOption('LV02');
  await page.getByTestId('scene-select').selectOption('NX-3600');
  await expect.poll(async () => {
    const s = await storeSnapshot(page);
    return [s.levelId, s.sceneId, s.entityCount];
  }).toEqual(['LV02', 'NX-3600', 0]);
  const total = LV02.steps.length;
  await expect(page.getByTestId('step-count')).toHaveText(`0/${total}`);
  expect(await ghostUids(page, LV02)).toEqual([...LV02.steps[0]!.solutionUids]);
  await expect(page.getByTestId('field-tip')).toContainText(LV02.steps[0]!.tip!);

  // 步驟 1 先手動（store）加入，確認推進，再以示範解答補齊
  const s1 = new Set(LV02.steps[0]!.solutionUids);
  await addEntities(page, LV02.solution.filter((e) => s1.has(e.uid)));
  await expect(page.getByTestId('step-count')).toHaveText(`1/${total}`);
  await page.getByTestId('load-solution').click();
  await expect(page.getByTestId('step-count')).toHaveText(`${total}/${total}`);
  await waitFrames(page, 3);
  await expectPassed100(page);
  expectNoErrors(log);
});
