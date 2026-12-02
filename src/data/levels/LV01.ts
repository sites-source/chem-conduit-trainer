/**
 * LV.01 非防爆區 EMT 上管至 QR 線槽（Gate 2 決議 10）
 * VMB-01 上箱右側面 → 機台間隙立柱上管 → 越過排氣風管 → QR30 線槽上緣（QRPS1＋パイラッククリップ）。
 * 參考解答座標為 design-assumption；必須通過 validator 零 fail（tests/unit/levels.solution.test.ts）。
 */
import { autoRackClamp } from '../../core/snapping';
import { getScene } from '../scenes';
import type { LevelConfig, PlacedEntity } from '../../types';
import { channelClamp, factoryBend, inline, part, post, run, straight, v, X, Y, Z } from './build';

const OD = 25.4; // E25（catalog DW825K）
const P0 = v(4078, 1900, 266); // VMB-01 upper-entry-right（世界座標）
const RISER_X = 4296; // 機台間隙中心
const TOP_Y = 4635; // 管中心：QR 親桁上緣 4600 ＋ OD/2 ＋ 約 22 mm
const END_Z = 1250;

const conduit = run('lv01-run', 'E25', P0, X, [
  straight(RISER_X - P0.x - 170), // DS03：直腳 50＋R120
  factoryBend('pana-DS0325', Y),
  straight(TOP_Y - 170 - (P0.y + 170)),
  factoryBend('pana-DS0325', Z),
  straight(END_Z - (P0.z + 170)),
], { start: 'VMB-01/upper-entry-right' });

const rackRef = getScene('NX-4200').cableRack!;
const rackClamps = autoRackClamp(conduit, rackRef, 'top');

const solution: PlacedEntity[] = [
  post('lv01-post0', 'negurosu-D1', { along: 'x', centre: 4150, back: P0.z - OD / 2 - 30, facing: Z, y0: 0, y1: 2000 }),
  post('lv01-post', 'negurosu-D1', { along: 'x', centre: RISER_X, back: P0.z - OD / 2 - 30, facing: Z, y0: 0, y1: 4500 }),
  part('lv01-conn', 'pana-DS02252', P0, v(0, 0, 0)),
  conduit,
  channelClamp('lv01-clamp0', 'negurosu-DC25DC22', v(4150, P0.y, P0.z), X, Z, OD), // JP：箱體近端 ≤ 300（沿管 72）
  channelClamp('lv01-clamp1', 'negurosu-DC25DC22', v(RISER_X, 2100, P0.z), Y, Z, OD),
  channelClamp('lv01-clamp2', 'negurosu-DC25DC22', v(RISER_X, 3500, P0.z), Y, Z, OD),
  channelClamp('lv01-clamp3', 'negurosu-DC25DC22', v(RISER_X, 4300, P0.z), Y, Z, OD),
  ...rackClamps.flatMap((c, i) => [
    part(`lv01-bracket${i}`, c.bracket.partId, c.bracket.positionMm, c.bracket.rotationDeg, { rackClampSide: 'top' }),
    part(`lv01-clip${i}`, c.clip.partId, c.clip.positionMm, c.clip.rotationDeg, { rackClampSide: 'top' }),
  ]),
  inline('lv01-bushing', 'pana-DS5425', v(RISER_X, TOP_Y, END_Z), Z),
];

export const LV01: LevelConfig = {
  id: 'LV01',
  title: { zhTW: 'EMT 上管至 QR 線槽', ja: 'EMT 立上げ → QR ラック', en: 'EMT Riser to QR Rack' },
  sceneIds: ['NX-4200', 'NX-3600'],
  system: 'EMT',
  sizes: ['E25'],
  allowedPartIds: ['negurosu-D1', 'pana-DS02252', 'pana-DS0325', 'pana-DS0125', 'negurosu-DC25DC22', 'negurosu-QRPS1', 'negurosu-QRPV1', 'negurosu-K10L', 'negurosu-25C22C', 'pana-DS5425'],
  fromPort: 'VMB-01/upper-entry-right',
  toPort: 'RACK',
  rackSide: 'top',
  steps: [
    { id: 's1', title: { zhTW: '安裝間隙 C 型鋼立柱', ja: '隙間にダクターチャンネル支柱', en: 'Install C-channel post' }, tip: '支撐先於管路：先立柱、後佈管（安裝順序 DAG）。', requires: ['channel'], solutionUids: ['lv01-post0', 'lv01-post'] },
    { id: 's2', title: { zhTW: 'VMB 箱體裝盒接頭', ja: 'ボックスコネクタ取付', en: 'Box connector at VMB' }, tip: 'EMT 入盒用 DS02 アースコネ，箱內以 C 系列ロックナット鎖固。', requires: ['emt-box-connector'], solutionUids: ['lv01-conn'] },
    { id: 's3', title: { zhTW: '佈 E25 管（DS03 成品彎）', ja: 'E25 配管（DS03 ノーマルベンド）', en: 'Run E25 with DS03 bends' }, tip: 'EMT 不現場彎管，方向變化一律用 DS03 成品彎頭。', requires: ['run'], solutionUids: ['lv01-run'] },
    { id: 's4', title: { zhTW: '立柱管夾固定', ja: 'ダクタークリップで固定', en: 'Clamp to post' }, tip: '箱體近端與管段固定點間距依規程（TW 900／1500）。', requires: ['channel-clamp'], solutionUids: ['lv01-clamp0', 'lv01-clamp1', 'lv01-clamp2', 'lv01-clamp3'] },
    { id: 's5', title: { zhTW: 'QR 線槽蝴蝶夾＋管端護口', ja: 'QRPS1＋パイラッククリップ＋ブッシング', en: 'Rack clamp + end bushing' }, tip: '靠近線槽 80 mm 內自動產生 QRPS1＋パイラッククリップ；管端加護口。', requires: ['rack-conduit-bracket', 'pipe-rack-clip', 'emt-end-bushing'], solutionUids: [...rackClamps.flatMap((_, i) => [`lv01-bracket${i}`, `lv01-clip${i}`]), 'lv01-bushing'] },
  ],
  solution,
};
