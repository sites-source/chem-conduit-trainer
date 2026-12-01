/**
 * ⚠ PLACEHOLDER — 暫用關卡中繼資料（只供 HUD 顯示）。
 * src/data/levels 目前為空；T5-1 由 Orchestrator 以正式 LevelConfig 取代本檔，
 * 屆時只需讓 `getLevelMeta` 改讀 src/data/levels，其他 UI 元件不必修改。
 * 內容僅摘自 implementation_plan.md §7.2 與 Gate 1 決議（R2/R3/R5/第 3 輪），不含任何實物尺寸或座標。
 * `requires` 語意：零件 PartKind，或特殊動作 'rsg-bend'（RSG 現場彎管）、'submit'（提交驗收）。
 */
import type { LevelConfig, LevelId } from '../types';

export type LevelMeta = Pick<LevelConfig, 'id' | 'title' | 'sceneIds' | 'system' | 'sizes' | 'steps'>;

export const PLACEHOLDER_LEVELS: Readonly<Record<LevelId, LevelMeta>> = {
  LV01: {
    id: 'LV01',
    title: { zhTW: 'EMT 上管至 QR 線槽', ja: 'EMT 立上げ → QR ケーブルラック', en: 'EMT riser to QR cable rack' },
    sceneIds: ['NX-4200', 'NX-3600'],
    system: 'EMT',
    sizes: ['E25'],
    steps: [
      { id: 'support', title: { zhTW: '安裝 C 型鋼支撐', ja: 'みぞ形鋼取付', en: 'Install channel' }, requires: ['channel'], tip: '支撐先於管路：先裝 C 型鋼與管束，再佈管（安裝順序 DAG）。' },
      { id: 'clamp', title: { zhTW: '安裝管束', ja: '管支持金具取付', en: 'Install conduit clamp' }, requires: ['channel-clamp'], tip: '管束須匹配實際外徑：E25 與 G22 外徑不同，不可混用。' },
      { id: 'bend', title: { zhTW: 'DS03 成品 90° 彎', ja: 'DS03 ノーマルベンド', en: 'DS03 factory 90° bend' }, requires: ['emt-normal-bend'], tip: 'EMT 不現場彎管；方向變化一律用 Panasonic DS03 成品彎頭。' },
      { id: 'rack', title: { zhTW: '蝴蝶夾扣上 QR 線槽', ja: 'パイラッククリップで固定', en: 'Clip onto QR rack' }, requires: ['pipe-rack-clip'], tip: '上緣用 QRPS1／QRPV1；下緣 K10L 屬公司實務作法（非原廠應用例）。' },
      { id: 'submit', title: { zhTW: '提交驗收', ja: '検査提出', en: 'Submit' }, requires: ['submit'] },
    ],
  },
  LV02: {
    id: 'LV02',
    title: { zhTW: '多層管架干涉跨越', ja: '多段配管架の干渉回避', en: 'Multi-tier rack crossing' },
    sceneIds: ['NX-4200', 'NX-3600'],
    system: 'EMT',
    sizes: ['E25'],
    steps: [
      { id: 'support', title: { zhTW: '門型吊架', ja: '門型吊り架台', en: 'Trapeze hanger' }, requires: ['trapeze-hanger'], tip: '電上化下：電線管水平段不得位於酸鹼化學管正下方。' },
      { id: 'zoffset', title: { zhTW: '兩個 DS03＋カップリング Z 形偏移', ja: 'DS03×2＋カップリングで Z オフセット', en: 'Z-offset with 2×DS03 + coupling' }, requires: ['emt-normal-bend', 'emt-coupling'], tip: 'EMT 以兩個 90° 成品彎＋カップリング做 Z 形偏移（Gate 1 R2）。' },
      { id: 'pullbox', title: { zhTW: '增設拉線盒', ja: 'プルボックス増設', en: 'Add pull box' }, requires: ['pull-box'], tip: '兩拉線盒間累計彎角超過門檻時，增設拉線盒重新起算。' },
      { id: 'rack', title: { zhTW: '扣上 QR 線槽', ja: 'QR ラックへ固定', en: 'Clip onto QR rack' }, requires: ['pipe-rack-clip'] },
      { id: 'submit', title: { zhTW: '提交驗收', ja: '検査提出', en: 'Submit' }, requires: ['submit'] },
    ],
  },
  LV03: {
    id: 'LV03',
    title: { zhTW: '防爆區 RSG＋密封接頭', ja: '防爆エリア 厚鋼＋シーリング', en: 'Hazardous area RSG + seals' },
    sceneIds: ['EX-4200', 'EX-3600'],
    system: 'RSG',
    sizes: ['G22', 'G36'],
    steps: [
      { id: 'support', title: { zhTW: '門型吊架', ja: '門型吊り架台', en: 'Trapeze hanger' }, requires: ['trapeze-hanger'], tip: '防爆區不設開放線槽，全段 RSG 厚鋼管沿 C 型鋼吊架佈設。' },
      { id: 'seal', title: { zhTW: '區界密封接頭', ja: '区画境界シーリング', en: 'Boundary sealing fitting' }, requires: ['seal-fitting'], tip: '穿越防爆區界處必裝 SFT／SFG 密封接頭。' },
      { id: 'bend', title: { zhTW: 'CACTUS 彎管', ja: 'カクタス曲げ', en: 'CACTUS bend' }, requires: ['rsg-bend'], tip: 'RSG 彎曲中心半徑必須等於所選 CACTUS 鞋模 R。' },
      { id: 'box', title: { zhTW: 'STH-1 防爆盒入線', ja: 'STH-1 へ接続', en: 'Enter STH-1 box' }, requires: ['ex-junction-box'], tip: '化學區優先側面／底部入盒，避免頂部直入滲液。' },
      { id: 'submit', title: { zhTW: '提交驗收', ja: '検査提出', en: 'Submit' }, requires: ['submit'] },
    ],
  },
};

export const LEVEL_IDS: readonly LevelId[] = ['LV01', 'LV02', 'LV03'];

export function getLevelMeta(id: LevelId): LevelMeta {
  return PLACEHOLDER_LEVELS[id];
}
