/**
 * カクタス ベンダーシュー BS-G16〜BS-G54（SB型／GB型共用）。
 * EMT 不現場彎管（Gate 1 決議 1），故不收錄 BS-C 系列；RSG 彎曲中心半徑必須＝鞋模 R（Gate 1 R6）。
 * 來源：REAL_ASSET_SPECS §5、research/T0-1d §2.1。
 */
import type { BenderShoeSpec, RsgSizeId } from '../../types';
import { catalogSrc } from './helpers';

const SRC = catalogSrc(
  'https://www.ccts.co.jp/products/bender-tool/bs-xx/',
  'research/T0-1d §2.1',
  'カクタスカタログ No.21（2026-07）p.32',
  'official',
  '內曲げ半径僅見於 2026 型錄；E 管不能使用（ご使用できません）',
);

/** [size, 中心 R, 內 R] */
const SHOES: readonly [RsgSizeId, number, number][] = [
  ['G16', 100, 90],
  ['G22', 120, 104],
  ['G28', 150, 131],
  ['G36', 180, 161],
  ['G42', 220, 193],
  ['G54', 240, 212],
];

export const BENDER_SHOES: readonly BenderShoeSpec[] = SHOES.map(([size, r, ri]) => ({
  id: `cactus-BS-${size}`,
  size,
  centerRadiusMm: r,
  innerRadiusMm: ri,
  maxAnglePerPushDeg: 90,
  compatibleBenders: ['SB', 'GB'],
  sourceRef: SRC,
}));
