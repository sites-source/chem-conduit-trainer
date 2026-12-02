import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/data/levels';
import { evaluateLevel } from '../../src/store/levelRuntime';
import type { RuleSetId } from '../../src/types';

/** 每個關卡的參考解答，在每個可遊玩場景與兩套規程下都必須零 fail、接通、且滿分附近 */
describe.each(Object.values(LEVELS).map((l) => [l!.id, l!] as const))('%s 參考解答', (_id, level) => {
  for (const sceneId of level.sceneIds) {
    for (const ruleSet of ['TW_CNS', 'JP_JIS'] as RuleSetId[]) {
      it(`${sceneId} / ${ruleSet}`, () => {
        const r = evaluateLevel({ levelId: level.id, sceneId, ruleSet, entities: level.solution });
        const bad = r.issues.filter((i) => i.severity !== 'pass');
        expect(bad.map((i) => `${i.severity} ${i.ruleKey}: ${i.message}`)).toEqual([]);
        expect(r.connected).toBe(true);
        expect(r.passed).toBe(true);
        expect(r.score).toBe(100);
      });
    }
  }
});

import { getLevel } from '../../src/data/levels';
import {
  ghostEntities,
  isConnected,
  matchesSolutionEntity,
  scoreIssues,
  snapToGhost,
  stepProgress,
} from '../../src/store/levelRuntime';
import type { ConduitRun, PlacedEntity } from '../../src/types';

const failsOf = (levelId: 'LV01' | 'LV02' | 'LV03', sceneId: 'NX-4200' | 'EX-4200', entities: readonly PlacedEntity[]) =>
  evaluateLevel({ levelId, sceneId, ruleSet: 'TW_CNS', entities }).issues.filter((i) => i.severity === 'fail').map((i) => i.ruleKey);

describe('關卡必須抓得到錯誤', () => {
  it('LV03 防爆區誤用 EMT → 紅牌', () => {
    const lv = getLevel('LV03');
    const ents = lv.solution.map((e) => (e.uid === 'lv03-main' ? { ...(e as ConduitRun), size: 'E25' as const } : e));
    expect(failsOf('LV03', 'EX-4200', ents)).toContain('zone.emt-in-ex');
  });
  it('LV03 拿掉區界密封接頭 → seal.boundary', () => {
    const ents = getLevel('LV03').solution.filter((e) => e.uid !== 'lv03-seal-wall');
    expect(failsOf('LV03', 'EX-4200', ents)).toContain('seal.boundary');
  });
  it('LV01 先佈管後立柱 → 安裝順序違規', () => {
    const sol = getLevel('LV01').solution;
    const posts = sol.filter((e) => e.uid.startsWith('lv01-post'));
    const ents = [...sol.filter((e) => !e.uid.startsWith('lv01-post')), ...posts];
    expect(failsOf('LV01', 'NX-4200', ents)).toContain('order.support-before-conduit');
  });
  it('LV01 沒有管路 → 未接通', () => {
    const ents = getLevel('LV01').solution.filter((e) => e.type !== 'run');
    expect(isConnected(getLevel('LV01'), 'NX-4200', ents)).toBe(false);
    expect(failsOf('LV01', 'NX-4200', ents)).toContain('level.not-connected');
  });
});

describe('levelRuntime：步驟、鬼影、吸附、評分', () => {
  const lv = getLevel('LV01');
  it('步驟依參考解答逐步完成，鬼影指向下一步', () => {
    expect(stepProgress(lv, [])).toEqual(lv.steps.map(() => false));
    expect(ghostEntities(lv, []).map((e) => e.uid)).toEqual(lv.steps[0]!.solutionUids);
    const firstStep = lv.solution.filter((e) => lv.steps[0]!.solutionUids.includes(e.uid));
    expect(stepProgress(lv, firstStep)[0]).toBe(true);
    expect(ghostEntities(lv, firstStep).map((e) => e.uid)).toEqual(lv.steps[1]!.solutionUids);
    expect(stepProgress(lv, lv.solution).every(Boolean)).toBe(true);
    expect(ghostEntities(lv, lv.solution)).toEqual([]);
  });
  it('放置吸附到鄰近同品番鬼影；太遠或不同品番不吸附', () => {
    const post = lv.solution.find((e) => e.uid === 'lv01-post')!;
    if (post.type !== 'part') throw new Error();
    const near = { ...post.positionMm, x: post.positionMm.x + 80 };
    expect(snapToGhost(lv, 'negurosu-D1', near)?.uid).toBe('lv01-post');
    expect(snapToGhost(lv, 'negurosu-D1', { ...near, x: near.x + 500 })).toBeNull();
    expect(snapToGhost(lv, 'negurosu-D2', near)).toBeNull();
  });
  it('實體比對：零件位置容差 50mm、管路須同管徑', () => {
    const run = lv.solution.find((e) => e.type === 'run') as ConduitRun;
    expect(matchesSolutionEntity({ ...run, uid: 'x' }, run)).toBe(true);
    expect(matchesSolutionEntity({ ...run, size: 'E19' }, run)).toBe(false);
    const post = lv.solution.find((e) => e.uid === 'lv01-post')!;
    expect(matchesSolutionEntity(post, run)).toBe(false);
  });
  it('評分：fail −15、warn −5、有 fail 上限 59', () => {
    const mk = (severity: 'pass' | 'warn' | 'fail') => ({ ruleKey: 'k', severity, message: '', ruleRef: '', ruleSet: 'TW_CNS' as const, entityUids: [] });
    expect(scoreIssues([mk('pass')])).toBe(100);
    expect(scoreIssues([mk('warn'), mk('warn')])).toBe(90);
    expect(scoreIssues([mk('fail')])).toBe(59);
    expect(scoreIssues(Array.from({ length: 8 }, () => mk('fail')))).toBe(0);
  });
});

import { bendDirections, newUid, runEnd, startRunAtPort, syncRackClamps } from '../../src/store/levelRuntime';

describe('levelRuntime：編輯輔助', () => {
  it('startRunAtPort 由關卡起點端口出發；runEnd 追蹤終點', () => {
    const r = startRunAtPort('LV01', 'NX-4200', 'E25', 'r1');
    expect(r.startMm).toEqual({ x: 4078, y: 1900, z: 266 });
    expect(r.startDir).toEqual({ x: 1, y: 0, z: 0 });
    const r2 = { ...r, segments: [{ kind: 'straight' as const, lengthMm: 100 }] };
    expect(runEnd(r2).endMm.x).toBeCloseTo(4178);
  });
  it('bendDirections 只給正交方向', () => {
    expect(bendDirections({ x: 1, y: 0, z: 0 })).toHaveLength(4);
    expect(bendDirections({ x: 0, y: 1, z: 0 }).every((d) => d.y === 0)).toBe(true);
  });
  it('newUid 唯一', () => {
    expect(newUid('p')).not.toBe(newUid('p'));
  });
  it('syncRackClamps：LV01 管路自動產生上緣 QRPS1＋クリップ，切換下緣改 K10L；EX 場景無線槽', () => {
    const lv = getLevel('LV01');
    const run = lv.solution.find((e) => e.type === 'run')!;
    const top = syncRackClamps('NX-4200', [run], run.uid, 'top');
    expect(top.add.map((e) => (e.type === 'part' ? e.partId : ''))).toEqual(expect.arrayContaining(['negurosu-QRPS1', 'negurosu-25C22C']));
    const withTop = [run, ...top.add];
    const bottom = syncRackClamps('NX-4200', withTop, run.uid, 'bottom');
    expect(bottom.remove).toHaveLength(top.add.length);
    expect(syncRackClamps('EX-4200', [run], run.uid, 'top').add).toEqual([]);
    expect(syncRackClamps('NX-4200', [], 'none', 'top')).toEqual({ remove: [], add: [] });
  });
});
