/**
 * LV.02 非防爆區雙管並列＋XZ 平面繞行（Gate 2 決議 11）
 * A：VMB-02 上箱右側 → 立管 → 越過排氣風管 → QR30 下緣（K10L＋パイラッククリップ，公司實務作法）
 * B：VMB-02 下箱右側 → DS03 於 XZ 平面轉向 +Z（Z 向偏移，中段カップリング）→ DS03 上管 → QR30 下緣
 * 參考解答座標為 design-assumption；必須通過 validator 零 fail。
 */
import { autoRackClamp } from '../../core/snapping';
import { getScene } from '../scenes';
import type { LevelConfig, PlacedEntity } from '../../types';
import { channelClamp, factoryBend, inline, neg, part, post, run, straight, v, X, Y, Z } from './build';

const OD = 25.4; // E25
const BEND = 'pana-DS0325'; // DS03：直腳 50＋R120 → 每個彎在兩方向各推進 170
const BOTTOM_Y = 4467; // 管中心：QR 親桁下緣 4500 − OD/2 − 約 20
const END_Z = 1250;

// ── A：上箱 ──
const PA = v(5224, 1900, 266); // VMB-02 upper-entry-right
const AX = 5450;
const runA = run('lv02-runA', 'E25', PA, X, [
  straight(AX - PA.x - 170),
  factoryBend(BEND, Y),
  straight(BOTTOM_Y - 170 - (PA.y + 170)),
  factoryBend(BEND, Z),
  straight(END_Z - (PA.z + 170)),
], { start: 'VMB-02/upper-entry-right' });

// ── B：下箱 ──
const PB = v(5179, 900, 271); // VMB-02 lower-entry-right
const BX = PB.x + 170; // 5349
const BZ = 900; // 立管 Z：越過排氣風管外緣（Z 865）
const runB = run('lv02-runB', 'E25', PB, X, [
  factoryBend(BEND, Z),
  straight(BZ - 170 - (PB.z + 170)),
  factoryBend(BEND, Y),
  straight(BOTTOM_Y - 170 - (PB.y + 170)),
  factoryBend(BEND, Z),
  straight(END_Z - (BZ + 170)),
], { start: 'VMB-02/lower-entry-right' });

const rackRef = getScene('NX-4200').cableRack!;
const rackParts = (prefix: string, r: typeof runA) =>
  autoRackClamp(r, rackRef, 'bottom').flatMap((c, i) => [
    part(`${prefix}-bracket${i}`, c.bracket.partId, c.bracket.positionMm, c.bracket.rotationDeg, { rackClampSide: 'bottom' }),
    part(`${prefix}-clip${i}`, c.clip.partId, c.clip.positionMm, c.clip.rotationDeg, { rackClampSide: 'bottom' }),
  ]);
const rackA = rackParts('lv02-a', runA);
const rackB = rackParts('lv02-b', runB);

const solution: PlacedEntity[] = [
  post('lv02-postA0', 'negurosu-D1', { along: 'x', centre: 5300, back: PA.z - OD / 2 - 30, facing: Z, y0: 0, y1: 2000 }),
  post('lv02-postA', 'negurosu-D1', { along: 'x', centre: AX, back: PA.z - OD / 2 - 30, facing: Z, y0: 0, y1: 4500 }),
  post('lv02-postB0', 'negurosu-D1', { along: 'z', centre: 451, back: BX - OD / 2 - 30, facing: X, y0: 0, y1: 1000 }),
  post('lv02-postB', 'negurosu-D1', { along: 'x', centre: BX, back: BZ + OD / 2 + 30, facing: neg(Z), y0: 0, y1: 4250 }),
  part('lv02-connA', 'pana-DS02252', PA),
  part('lv02-connB', 'pana-DS02252', PB),
  runA,
  runB,
  inline('lv02-couplingB', 'pana-DS0125', v(BX, PB.y, 600), Z),
  channelClamp('lv02-clampA0', 'negurosu-DC25DC22', v(5300, PA.y, PA.z), X, Z, OD),
  channelClamp('lv02-clampA1', 'negurosu-DC25DC22', v(AX, 2100, PA.z), Y, Z, OD),
  channelClamp('lv02-clampA2', 'negurosu-DC25DC22', v(AX, 3500, PA.z), Y, Z, OD),
  channelClamp('lv02-clampA3', 'negurosu-DC25DC22', v(AX, 4250, PA.z), Y, Z, OD),
  channelClamp('lv02-clampB0', 'negurosu-DC25DC22', v(BX, PB.y, 451), Z, X, OD),
  channelClamp('lv02-clampB1', 'negurosu-DC25DC22', v(BX, 1200, BZ), Y, neg(Z), OD),
  channelClamp('lv02-clampB2', 'negurosu-DC25DC22', v(BX, 2600, BZ), Y, neg(Z), OD),
  channelClamp('lv02-clampB3', 'negurosu-DC25DC22', v(BX, 4000, BZ), Y, neg(Z), OD),
  ...rackA,
  ...rackB,
  inline('lv02-bushingA', 'pana-DS5425', v(AX, BOTTOM_Y, END_Z), Z),
  inline('lv02-bushingB', 'pana-DS5425', v(BX, BOTTOM_Y, END_Z), Z),
];

const uids = (ps: readonly PlacedEntity[]) => ps.map((p) => p.uid);

export const LV02: LevelConfig = {
  id: 'LV02',
  title: { zhTW: '雙管並列＋XZ 平面繞行', ja: '2 本並列＋XZ 面迂回', en: 'Parallel Runs + XZ Detour' },
  sceneIds: ['NX-4200', 'NX-3600'],
  system: 'EMT',
  sizes: ['E25'],
  allowedPartIds: ['negurosu-D1', 'pana-DS02252', 'pana-DS0325', 'pana-DS0125', 'negurosu-DC25DC22', 'negurosu-QRPS1', 'negurosu-QRPV1', 'negurosu-K10L', 'negurosu-25C22C', 'pana-DS5425'],
  fromPort: 'VMB-02/upper-entry-right',
  toPort: 'RACK',
  rackSide: 'bottom',
  steps: [
    { id: 's1', title: { zhTW: '安裝 4 支 C 型鋼立柱', ja: 'ダクターチャンネル支柱 ×4', en: 'Install 4 posts' }, tip: '下管柱位避開排氣風管（Z 615–865）與 VMB 前門掃掠區。', requires: ['channel'], solutionUids: ['lv02-postA0', 'lv02-postA', 'lv02-postB0', 'lv02-postB'] },
    { id: 's2', title: { zhTW: '上下箱盒接頭', ja: 'ボックスコネクタ ×2', en: 'Box connectors ×2' }, requires: ['emt-box-connector'], solutionUids: ['lv02-connA', 'lv02-connB'] },
    { id: 's3', title: { zhTW: '佈 A 管（上箱）', ja: 'A 管配管', en: 'Run A' }, tip: '電上化下：水平段走在化學管與排氣風管上方。', requires: ['run'], solutionUids: ['lv02-runA'] },
    { id: 's4', title: { zhTW: '佈 B 管：XZ 平面轉向避讓', ja: 'B 管：XZ 面で迂回', en: 'Run B: detour in XZ plane' }, tip: '切到 XZ 工作平面，先往 +Z 繞過 A 管與排氣風管，再上管；中段以カップリング接管。', requires: ['run', 'emt-coupling'], solutionUids: ['lv02-runB', 'lv02-couplingB'] },
    { id: 's5', title: { zhTW: '管夾固定', ja: 'ダクタークリップ固定', en: 'Clamps' }, requires: ['channel-clamp'], solutionUids: ['lv02-clampA0', 'lv02-clampA1', 'lv02-clampA2', 'lv02-clampA3', 'lv02-clampB0', 'lv02-clampB1', 'lv02-clampB2', 'lv02-clampB3'] },
    { id: 's6', title: { zhTW: '線槽下緣 K10L＋蝴蝶夾、護口', ja: 'K10L＋パイラッククリップ＋ブッシング', en: 'K10L + clips + bushings' }, tip: 'K10L 夾親桁下緣為公司實務作法（非原廠應用例）。', requires: ['rack-conduit-bracket', 'pipe-rack-clip', 'emt-end-bushing'], solutionUids: [...uids(rackA), ...uids(rackB), 'lv02-bushingA', 'lv02-bushingB'] },
  ],
  solution,
};
