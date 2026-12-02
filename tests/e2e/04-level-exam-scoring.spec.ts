/**
 * [QA / Verifier] 計畫書 §8.3 04-level-exam-scoring：自由實戰模式 LV.03（EX-4200 防爆區）
 * 1) 主管改為 EMT E25 → 提交 → 驗收抽屜列出 zone.emt-in-ex 紅牌與條文（ruleRef）→ 點擊條目飛鏡定位（cameraFocus）。
 * 2) Ctrl+Z 回到 RSG G22 參考解答 → 提交 → PASS。
 * 3) 頂部列切換 TW_CNS／JP_JIS → ruleSet 改變、驗收結果失效 → 重新提交仍可正常出報告。
 */
import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../../src/data/levels';
import type { LevelConfig } from '../../src/types';
import { collectErrors, expectNoErrors, openLevel, storeSnapshot, waitFrames } from './helpers';

const LV03 = LEVELS.LV03 as LevelConfig;
const MAIN_UID = 'lv03-main';

/** 教學模式載入示範解答後切到自由實戰（實戰模式沒有示範解答按鈕） */
async function setupExamWithSolution(page: Page, scene: string) {
  await openLevel(page, 'LV03', scene);
  await page.getByTestId('load-solution').click();
  await expect.poll(async () => (await storeSnapshot(page)).entityCount).toBe(LV03.solution.length);
  await page.getByTestId('mode-exam').click();
  await expect(page.getByTestId('mode-exam')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('load-solution')).toHaveCount(0);
  await expect(page.getByTestId('step-pills')).toHaveCount(0);
  await expect(page.getByTestId('field-tip')).toHaveCount(0);
  const s = await storeSnapshot(page);
  expect(s.mode).toBe('exam');
  expect(s.entityCount).toBe(LV03.solution.length);
}

async function submit(page: Page) {
  // 抽屜全高覆蓋右上角提交鈕（設計如此）：使用者需先關閉抽屜再重新提交
  const drawer = page.getByTestId('report-drawer');
  if ((await drawer.getAttribute('data-open')) === 'true') {
    await page.getByTestId('report-close').click();
    await expect(drawer).toHaveAttribute('data-open', 'false');
  }
  await page.getByTestId('submit-btn').click();
  await expect(page.getByTestId('report-drawer')).toHaveAttribute('data-open', 'true');
  await expect(page.getByTestId('report-verdict')).toBeVisible();
}

test('LV03 exam EX-4200: EMT in explosion-proof zone → FAIL with ruleRef, click flies camera; fix → PASS', async ({ page }) => {
  const log = collectErrors(page);
  await setupExamWithSolution(page, 'EX-4200');

  // 主管 G22 → E25（UI 在防爆區不提供 EMT，故以 store.updateEntity 製造違規；仍是一筆可 undo 的動作）
  await page.evaluate((uid) => {
    const st = window.__SESSION_STORE__!.getState();
    const run = st.entities.find((e) => e.uid === uid);
    if (!run || run.type !== 'run') throw new Error('main run missing');
    st.updateEntity({ ...run, size: 'E25' });
  }, MAIN_UID);

  await submit(page);
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'false');
  await expect(page.getByTestId('report-verdict')).toContainText('FAIL');

  const emtIssue = await page.evaluate(() => window.__SESSION_STORE__!.getState().issues.find((i) => i.ruleKey === 'zone.emt-in-ex') ?? null);
  expect(emtIssue, 'zone.emt-in-ex issue').not.toBeNull();
  expect(emtIssue!.severity).toBe('fail');
  expect(emtIssue!.entityUids).toContain(MAIN_UID);
  expect(emtIssue!.focusMm).toBeTruthy();
  expect(emtIssue!.ruleRef).toContain('防爆區');

  // 分數 ≤ 59（有 FAIL）
  const label = await page.getByTestId('score-ring').getAttribute('aria-label');
  const score = Number(label!.replace(/\D+/g, ''));
  expect(score).toBeLessThanOrEqual(59);

  // 抽屜條目：訊息＋依據條文
  const item = page.getByTestId('report-issue').filter({ hasText: '防爆區使用 EMT E25' });
  await expect(item).toHaveCount(1);
  await expect(item).toHaveAttribute('data-severity', 'fail');
  await expect(item).toContainText(`依據：${emtIssue!.ruleRef}`);
  await expect(item).toBeEnabled();

  // 點擊 → 飛鏡（cameraFocus）＋選取違規管路，畫面改變
  const before = await page.getByTestId('viewport').locator('canvas').screenshot();
  await item.click();
  await expect.poll(async () => (await storeSnapshot(page)).cameraFocus?.targetMm).toEqual(emtIssue!.focusMm);
  expect((await storeSnapshot(page)).selection).toBe(MAIN_UID);
  await page.waitForTimeout(800); // 飛鏡動畫 0.6 s
  await waitFrames(page, 3);
  const after = await page.getByTestId('viewport').locator('canvas').screenshot();
  expect(after.equals(before), 'camera fly should change the view').toBe(false);

  // 修正：Ctrl+Z 撤銷管徑變更 → 回到參考解答
  await page.getByTestId('report-close').click();
  await expect(page.getByTestId('report-drawer')).toHaveAttribute('data-open', 'false');
  await page.keyboard.press('Control+z');
  await expect
    .poll(() => page.evaluate((uid) => window.__SESSION_STORE__!.getState().entities.find((e) => e.uid === uid)?.type === 'run' && (window.__SESSION_STORE__!.getState().entities.find((e) => e.uid === uid) as { size: string }).size, MAIN_UID))
    .toBe('G22');
  expect((await storeSnapshot(page)).submitted).toBe(false);

  await submit(page);
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');
  await expect(page.getByTestId('report-issue').filter({ hasText: '防爆區使用 EMT' })).toHaveCount(0);
  await expect(page.getByTestId('report-drawer').locator('[data-severity="fail"]')).toHaveCount(0);
  expectNoErrors(log);
});

test('LV03 exam: TW_CNS / JP_JIS switch updates ruleSet, invalidates result, re-submit works', async ({ page }) => {
  const log = collectErrors(page);
  await setupExamWithSolution(page, 'EX-4200');
  await expect(page.getByTestId('rule-TW_CNS')).toHaveAttribute('aria-pressed', 'true');

  await submit(page);
  await expect(page.getByTestId('report-ruleset')).toHaveText('TW_CNS');
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');

  await page.getByTestId('rule-JP_JIS').click();
  await expect(page.getByTestId('rule-JP_JIS')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('rule-TW_CNS')).toHaveAttribute('aria-pressed', 'false');
  let s = await storeSnapshot(page);
  expect(s.ruleSet).toBe('JP_JIS');
  expect(s.submitted).toBe(false);
  expect(s.issueCount).toBe(0);
  await expect(page.getByTestId('report-verdict')).toHaveCount(0);

  await submit(page);
  await expect(page.getByTestId('report-ruleset')).toHaveText('JP_JIS');
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');
  const jpIssues = await page.evaluate(() => window.__SESSION_STORE__!.getState().issues.map((i) => i.ruleSet));
  expect(jpIssues.every((r) => r === 'JP_JIS')).toBe(true);

  // 切回 TW_CNS 再提交
  await page.getByTestId('rule-TW_CNS').click();
  s = await storeSnapshot(page);
  expect(s.ruleSet).toBe('TW_CNS');
  await submit(page);
  await expect(page.getByTestId('report-ruleset')).toHaveText('TW_CNS');
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');
  expectNoErrors(log);
});

test('LV03 exam EX-3600: reference solution passes; empty scene reports not-connected', async ({ page }) => {
  const log = collectErrors(page);
  await openLevel(page, 'LV03', 'EX-3600');
  await page.getByTestId('mode-exam').click();
  await submit(page);
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'false');
  await expect(page.getByTestId('report-title')).toContainText('管路尚未接通');
  await page.getByTestId('report-close').click();
  await page.getByTestId('mode-guided').click();
  await page.getByTestId('load-solution').click();
  await page.getByTestId('mode-exam').click();
  await waitFrames(page, 3);
  await submit(page);
  await expect(page.getByTestId('report-verdict')).toHaveAttribute('data-passed', 'true');
  expectNoErrors(log);
});
