import { describe, expect, it } from 'vitest';
import { createSessionStore, initialSessionData } from '../../src/store/sessionStore';
import type { PlacedPart } from '../../src/types';

const part = (uid: string, x = 0): PlacedPart => ({
  type: 'part',
  uid,
  partId: 'negurosu-D1',
  positionMm: { x, y: 0, z: 0 },
  rotationDeg: { x: 0, y: 0, z: 0 },
});

describe('sessionStore 施工時間軸與 Undo/Redo', () => {
  it('add → undo → redo 完整回溯', () => {
    const s = createSessionStore();
    s.getState().addEntity(part('a'));
    s.getState().addEntity(part('b'));
    expect(s.getState().entities.map((e) => e.uid)).toEqual(['a', 'b']);

    s.getState().undo();
    expect(s.getState().entities.map((e) => e.uid)).toEqual(['a']);
    expect(s.getState().canRedo()).toBe(true);

    s.getState().redo();
    expect(s.getState().entities.map((e) => e.uid)).toEqual(['a', 'b']);
    expect(s.getState().canRedo()).toBe(false);
  });

  it('update 可復原為更新前狀態', () => {
    const s = createSessionStore();
    s.getState().addEntity(part('a', 0));
    s.getState().updateEntity(part('a', 500));
    expect((s.getState().entities[0] as PlacedPart).positionMm.x).toBe(500);
    s.getState().undo();
    expect((s.getState().entities[0] as PlacedPart).positionMm.x).toBe(0);
    s.getState().redo();
    expect((s.getState().entities[0] as PlacedPart).positionMm.x).toBe(500);
  });

  it('remove 復原後保持原本安裝順序（DAG 驗證依賴順序）', () => {
    const s = createSessionStore();
    ['a', 'b', 'c'].forEach((u) => s.getState().addEntity(part(u)));
    s.getState().select('b');
    s.getState().removeEntity('b');
    expect(s.getState().entities.map((e) => e.uid)).toEqual(['a', 'c']);
    expect(s.getState().selection).toBeNull();
    s.getState().undo();
    expect(s.getState().entities.map((e) => e.uid)).toEqual(['a', 'b', 'c']);
  });

  it('新動作會清空 redo 堆疊，並使驗收結果失效', () => {
    const s = createSessionStore();
    s.getState().addEntity(part('a'));
    s.getState().setIssues([
      { ruleKey: 'x', severity: 'fail', message: 'm', ruleRef: 'r', ruleSet: 'TW_CNS', entityUids: [] },
    ]);
    s.getState().setSubmitted(true);
    s.getState().undo();
    expect(s.getState().issues).toEqual([]);
    expect(s.getState().submitted).toBe(false);
    s.getState().addEntity(part('b'));
    expect(s.getState().canRedo()).toBe(false);
  });

  it('空堆疊 undo/redo 不改變狀態；重複 uid 與未知 uid 拋錯', () => {
    const s = createSessionStore();
    const before = s.getState().entities;
    s.getState().undo();
    s.getState().redo();
    expect(s.getState().entities).toBe(before);
    s.getState().addEntity(part('a'));
    expect(() => s.getState().addEntity(part('a'))).toThrow(/duplicate/);
    expect(() => s.getState().updateEntity(part('zzz'))).toThrow(/unknown/);
    s.getState().removeEntity('zzz');
    expect(s.getState().entities).toHaveLength(1);
  });

  it('切換關卡徹底重置關卡狀態，但保留視圖偏好', () => {
    const s = createSessionStore();
    s.getState().loadLevel('LV01', 'NX-4200');
    s.getState().addEntity(part('a'));
    s.getState().select('a');
    s.getState().setFeature('CDS-01/exhaust', true);
    s.getState().focusCamera({ x: 1, y: 2, z: 3 });
    s.getState().toggleColorMode();

    s.getState().loadLevel('LV03', 'EX-3600');
    const st = s.getState();
    expect(st.levelId).toBe('LV03');
    expect(st.sceneId).toBe('EX-3600');
    expect(st.entities).toEqual([]);
    expect(st.past).toEqual([]);
    expect(st.future).toEqual([]);
    expect(st.selection).toBeNull();
    expect(st.features).toEqual({});
    expect(st.cameraFocus).toBeNull();
    expect(st.colorMode).toBe('bim');
  });

  it('resetLevel 清空關卡狀態但保留關卡與場景', () => {
    const s = createSessionStore();
    s.getState().loadLevel('LV02', 'NX-3600');
    s.getState().addEntity(part('a'));
    s.getState().resetLevel();
    expect(s.getState().entities).toEqual([]);
    expect(s.getState().levelId).toBe('LV02');
  });

  it('視圖與工具切換', () => {
    const s = createSessionStore();
    const st = () => s.getState();
    st().toggleToolMode();
    expect(st().toolMode).toBe('bend');
    st().toggleToolMode();
    st().setToolMode('bend');
    expect(st().toolMode).toBe('bend');
    st().setAxisLock('x');
    expect(st().axisLock).toBe('x');
    st().setAxisLock('x');
    expect(st().axisLock).toBe('none');
    st().setWorkplane('XY');
    expect(st().workplane).toBe('XY');
    st().toggleColorMode();
    expect(st().colorMode).toBe('bim');
    st().toggleClearance();
    expect(st().showClearance).toBe(false);
    st().toggleHumanScale();
    expect(st().showHumanScale).toBe(true);
    st().toggleBendPanel();
    expect(st().bendPanelOpen).toBe(false);
    st().setViewPreset('top');
    expect(st().viewPreset).toBe('top');
    st().setMode('exam');
    expect(st().mode).toBe('exam');
    st().setRuleSet('JP_JIS');
    expect(st().ruleSet).toBe('JP_JIS');
    st().focusCamera({ x: 0, y: 0, z: 0 });
    st().focusCamera({ x: 0, y: 0, z: 0 });
    expect(st().cameraFocus?.seq).toBe(2);
  });

  it('初始值', () => {
    const d = initialSessionData();
    expect(d.mode).toBe('guided');
    expect(d.ruleSet).toBe('TW_CNS');
    expect(d.colorMode).toBe('real');
  });
});

describe('放置模式與作用中管路', () => {
  it('setter 與關卡切換重置', () => {
    const s = createSessionStore();
    s.getState().setPlacingPart('negurosu-D1');
    s.getState().setActiveSize('E25');
    s.getState().addEntity(part('r'));
    s.getState().setActiveRun('r');
    expect(s.getState().placingPartId).toBe('negurosu-D1');
    s.getState().removeEntity('r');
    expect(s.getState().activeRunUid).toBeNull();
    s.getState().setActiveRun('x');
    s.getState().loadLevel('LV01', 'NX-4200');
    expect(s.getState().placingPartId).toBeNull();
    expect(s.getState().activeRunUid).toBeNull();
    expect(s.getState().activeSize).toBe('E25');
  });
});
