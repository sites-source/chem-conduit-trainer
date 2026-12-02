/**
 * LV.03 防爆區 RSG＋密封接頭（Gate 2 決議 12）
 * 牆外 LCP（非防爆）→ 立管 → BS-G22 鞋模彎 → 穿防爆區界牆（SFT 區界密封）→ Y=3000 水平 → 彎下至機台間隙
 * → SFT（距 STH-1 管口 ≤ 50mm，TW Ex d／Gate 2 決議 7）→ STH-1 → SFT → SUM ユニオン → VMB-02 上箱左側。
 * 參考解答座標為 design-assumption；必須通過 validator 零 fail。
 */
import type { LevelConfig, PlacedEntity } from '../../types';
import { channelClamp, inline, neg, part, post, run, shoeBend, straight, v, X, Y, Z } from './build';

const OD = 26.5; // G22
const SHOE = 'cactus-BS-G22';
const R = 120; // BS-G22 中心半徑
const P0 = v(-700, 1600, 250); // LCP-01 top-out（EX 場景，牆外）
const H = 3000; // 水平段中心高
const DROP_X = 4246; // 機台間隙
const STH_TOP_Y = 1975;
const PZ = P0.z;
const BACK = PZ - OD / 2 - 30; // C 型鋼背面 Z

const main = run('lv03-main', 'G22', P0, Y, [
  straight(H - R - P0.y),
  shoeBend(SHOE, R, 90, X),
  straight(DROP_X - R - (P0.x + R)),
  shoeBend(SHOE, R, 90, neg(Y)),
  straight(H - R - STH_TOP_Y),
], { start: 'LCP-01/top-out' });

const STH_FACE_X = DROP_X + 100; // STH-1 長邊 200 沿 X
const VMB_X = 4514; // VMB-02 upper-entry-left 箱面
const out = run('lv03-out', 'G22', v(STH_FACE_X, 1900, PZ), X, [straight(VMB_X - STH_FACE_X)], { end: 'VMB-02/upper-entry-left' });

const hang = (uid: string, x: number, y0: number) => post(uid, 'negurosu-D1', { along: 'x', centre: x, back: BACK, facing: Z, y0, y1: 6400 });
const clampH = (uid: string, x: number) => channelClamp(uid, 'negurosu-DC25DC22', v(x, H, PZ), X, Z, OD);
const clampV = (uid: string, x: number, y: number) => channelClamp(uid, 'negurosu-DC25DC22', v(x, y, PZ), Y, Z, OD);

const solution: PlacedEntity[] = [
  // 支撐（天花吊下 C 型鋼）
  hang('lv03-post0', P0.x, 1650),
  hang('lv03-post1', -300, H - 50),
  hang('lv03-post2', 1100, H - 50),
  hang('lv03-post3', 2500, H - 50),
  hang('lv03-post4', 3900, H - 50),
  hang('lv03-post5', DROP_X, 2150),
  // 防爆盒 → 密封接頭 → RSG（安裝順序）
  part('lv03-sth', 'shimada-STH-1', v(DROP_X, 1900, PZ - 60), v(90, 0, 0)),
  inline('lv03-seal-wall', 'shimada-SFT-22H', v(60, H, PZ), X),
  inline('lv03-seal-sth-in', 'shimada-SFT-22H', v(DROP_X, STH_TOP_Y + 45, PZ), Y),
  inline('lv03-seal-sth-out', 'shimada-SFT-22H', v(STH_FACE_X + 45, 1900, PZ), X),
  main,
  out,
  inline('lv03-union', 'shimada-SUM-22L', v(VMB_X - 30, 1900, PZ), X),
  // 固定
  clampV('lv03-clamp0', P0.x, 1850),
  clampV('lv03-clamp1', P0.x, 2700),
  clampH('lv03-clamp2', -300),
  clampH('lv03-clamp3', 1100),
  clampH('lv03-clamp4', 2500),
  clampH('lv03-clamp5', 3900),
  clampV('lv03-clamp6', DROP_X, 2200),
  // LCP 側管端
  inline('lv03-bushing', 'pana-DFZ1522', P0, Y),
];

export const LV03: LevelConfig = {
  id: 'LV03',
  title: { zhTW: '防爆區 RSG＋密封接頭', ja: '防爆エリア 厚鋼＋シーリング', en: 'Hazardous Zone RSG + Seals' },
  sceneIds: ['EX-4200', 'EX-3600'],
  system: 'RSG',
  sizes: ['G22'],
  allowedPartIds: ['negurosu-D1', 'negurosu-DC25DC22', 'shimada-STH-1', 'shimada-SFT-22H', 'shimada-SFG-22H', 'shimada-SFD-22H', 'shimada-SNP-22', 'shimada-SUM-22L', 'pana-DF1122', 'pana-DF1222', 'pana-DFZ1522'],
  fromPort: 'LCP-01/top-out',
  toPort: 'VMB-02/upper-entry-left',
  boxProtection: { 'lv03-sth': 'Exd' },
  steps: [
    { id: 's1', title: { zhTW: '天花吊下 C 型鋼', ja: '天井吊りダクター', en: 'Hanging C-channels' }, tip: '支撐先於管路；固定點間距依規程（TW 900／1500、JP 300／2000）。', requires: ['channel'], solutionUids: ['lv03-post0', 'lv03-post1', 'lv03-post2', 'lv03-post3', 'lv03-post4', 'lv03-post5'] },
    { id: 's2', title: { zhTW: '安裝 STH-1 防爆接線盒', ja: 'STH-1 取付', en: 'Install STH-1' }, tip: '防爆進線順序：防爆盒 → 密封接頭 → RSG 管。', requires: ['ex-junction-box'], solutionUids: ['lv03-sth'] },
    { id: 's3', title: { zhTW: '區界與箱體密封接頭', ja: '境界・ボックスのシーリング', en: 'Boundary & box seals' }, tip: '穿越防爆區界處必裝密封接頭，且與牆之間不得有其他接頭；STH-1（Ex d）管口 50 mm 內密封。', requires: ['seal-fitting'], solutionUids: ['lv03-seal-wall', 'lv03-seal-sth-in', 'lv03-seal-sth-out'] },
    { id: 's4', title: { zhTW: 'G22 主管（BS-G22 R120 彎管）', ja: 'G22 主配管（BS-G22 R120）', en: 'G22 main run (BS-G22 R120)' }, tip: 'RSG 彎曲半徑＝CACTUS 鞋模 R；防爆區嚴禁 EMT。', requires: ['run'], solutionUids: ['lv03-main'] },
    { id: 's5', title: { zhTW: 'STH-1 → VMB-02 連接', ja: 'STH-1 → VMB-02 接続', en: 'STH-1 to VMB-02' }, tip: '防爆件間以 SNP ニップル＋SUM ユニオン連接。', requires: ['run', 'ex-union'], solutionUids: ['lv03-out', 'lv03-union'] },
    { id: 's6', title: { zhTW: '管夾固定與管端護口', ja: 'クリップ固定・ブッシング', en: 'Clamps & bushing' }, requires: ['channel-clamp', 'rsg-bushing'], solutionUids: ['lv03-clamp0', 'lv03-clamp1', 'lv03-clamp2', 'lv03-clamp3', 'lv03-clamp4', 'lv03-clamp5', 'lv03-clamp6', 'lv03-bushing'] },
  ],
  solution,
};
