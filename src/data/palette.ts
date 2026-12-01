/**
 * 法規與 BIM 平塗色票（implementation_plan.md §4.2）。禁止漸層；只用單一 Hex。
 * 快捷鍵 C 切換 COLOR_MODES：'real'（實物鍍鋅＋法規識別色帶）↔ 'bim'（系統全色辨識）。
 */
import type { ObstaclePipe } from '../types';

export type HexColor = `#${string}`;

export interface TranslucentColor {
  color: HexColor;
  opacity: number;
}

export const PALETTE = {
  /** 電線管（電力／控制）：電気 淡黃紅 2.5YR 7/6 */
  conduit: { galv: '#B8C0C8', band: '#E88D4F' },
  /** 防爆配管／防爆件 */
  exConduit: { body: '#5E6770', band: '#D96B27' },
  /** 酸／鹼化學管：灰紫 2.5P 5/4 */
  chemical: '#8C7AA9',
  /** 氣體／N2 管：淡黃 2.5Y 8/6 */
  gas: '#E6CF6A',
  /** 純水／冷卻水：藍 2.5PB 5/8 */
  water: '#4A89C7',
  /** 排氣風管：計畫書未定義色票 → 沿用 SUS 灰（design-assumption） */
  exhaust: '#AEB6BF',
  /** CDS／VMB 機台本體 */
  machine: { pp: '#EAECEF', sus: '#AEB6BF', outline: '#334155' },
  /** 安全淨空／開門空間（15%＋虛線框） */
  clearance: { color: '#F59E0B', opacity: 0.15 },
  /** 違規／碰撞高亮 */
  violation: '#DC2626',
  /** 教學鬼影目標（30%） */
  ghost: { color: '#06B6D4', opacity: 0.3 },
} as const satisfies {
  conduit: { galv: HexColor; band: HexColor };
  exConduit: { body: HexColor; band: HexColor };
  chemical: HexColor;
  gas: HexColor;
  water: HexColor;
  exhaust: HexColor;
  machine: { pp: HexColor; sus: HexColor; outline: HexColor };
  clearance: TranslucentColor;
  violation: HexColor;
  ghost: TranslucentColor;
};

/** 障礙管上色（對應 ObstaclePipe.paletteKey） */
export const OBSTACLE_COLORS: Record<ObstaclePipe['paletteKey'], HexColor> = {
  chemical: PALETTE.chemical,
  gas: PALETTE.gas,
  water: PALETTE.water,
  exhaust: PALETTE.exhaust,
};

export type ColorModeId = 'real' | 'bim';

export interface ColorMode {
  id: ColorModeId;
  label: string;
  /** EMT 管體／色帶 */
  emt: { body: HexColor; band: HexColor };
  /** RSG／防爆件 管體／色帶 */
  rsg: { body: HexColor; band: HexColor };
}

export const COLOR_MODES: Record<ColorModeId, ColorMode> = {
  real: {
    id: 'real',
    label: '實物鍍鋅＋法規識別色帶',
    emt: { body: PALETTE.conduit.galv, band: PALETTE.conduit.band },
    rsg: { body: PALETTE.exConduit.body, band: PALETTE.exConduit.band },
  },
  bim: {
    id: 'bim',
    label: 'BIM 系統全色辨識',
    // 計畫書：電線管全色模式 #E88D4F
    emt: { body: PALETTE.conduit.band, band: PALETTE.conduit.band },
    // 計畫書未另定防爆件全色值 → 兩模式相同
    rsg: { body: PALETTE.exConduit.body, band: PALETTE.exConduit.band },
  },
};
