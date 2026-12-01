/**
 * [3D BIM Dev] 平塗材質工廠（零貼圖、零漸層）。
 * 只建立 MeshLambertMaterial／MeshBasicMaterial／LineBasicMaterial／LineDashedMaterial，從不設定 map。
 */
import {
  DoubleSide,
  FrontSide,
  LineBasicMaterial,
  LineDashedMaterial,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Material,
} from 'three';
import { COLOR_MODES, PALETTE, type ColorModeId } from '../../data/palette';
import type { ConduitSystem } from '../../types';
import type { GeoRole } from './types';

/** BIM 輪廓線色（計畫書 §4.2） */
export const OUTLINE_COLOR = PALETTE.machine.outline;
/** 待確認示意包絡：輪廓色＋低透明度（非實物外形） */
export const PENDING_OPACITY = 0.22;

export function resolveRoleColor(role: GeoRole, system: ConduitSystem | 'ANY', mode: ColorModeId): string {
  const cm = COLOR_MODES[mode];
  const sys = system === 'RSG' ? cm.rsg : cm.emt;
  switch (role) {
    case 'body':
      return sys.body;
    case 'thread':
      return sys.band;
    case 'insulator':
      return PALETTE.machine.outline;
    case 'support':
    case 'sheet':
      return PALETTE.conduit.galv;
    case 'box':
      return PALETTE.machine.pp;
    case 'ex-body':
      return cm.rsg.body;
    case 'pending':
      return PALETTE.ghost.color;
  }
}

const cache = new Map<string, Material>();

/** 依角色＋色值取得（快取的）平塗材質 */
export function getMaterial(role: GeoRole, color: string, opts: { transparentOpacity?: number } = {}): Material {
  const key = `${role}|${color}|${opts.transparentOpacity ?? ''}`;
  let m = cache.get(key);
  if (!m) {
    if (role === 'pending') {
      m = new MeshLambertMaterial({ color, transparent: true, opacity: PENDING_OPACITY, depthWrite: false, side: DoubleSide });
    } else {
      const transparent = opts.transparentOpacity !== undefined;
      m = new MeshLambertMaterial({
        color,
        side: role === 'sheet' ? DoubleSide : FrontSide,
        transparent,
        opacity: opts.transparentOpacity ?? 1,
        depthWrite: !transparent,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
    }
    cache.set(key, m);
  }
  return m;
}

const lineCache = new Map<string, Material>();

export function getLineMaterial(color: string = OUTLINE_COLOR, dashed = false, opacity = 1): Material {
  const key = `${color}|${dashed}|${opacity}`;
  let m = lineCache.get(key);
  if (!m) {
    const transparent = opacity < 1;
    m = dashed
      ? new LineDashedMaterial({ color, dashSize: 0.04, gapSize: 0.03, transparent, opacity })
      : new LineBasicMaterial({ color, transparent, opacity });
    lineCache.set(key, m);
  }
  return m;
}

/** 半透明淨空量體（琥珀 15%） */
export function getClearanceMaterial(): Material {
  const key = 'clearance';
  let m = cache.get(key);
  if (!m) {
    m = new MeshBasicMaterial({
      color: PALETTE.clearance.color,
      transparent: true,
      opacity: PALETTE.clearance.opacity,
      depthWrite: false,
      side: DoubleSide,
    });
    cache.set(key, m);
  }
  return m;
}

/** 測試用：列出所有已建立的材質 */
export function allCachedMaterials(): Material[] {
  return [...cache.values(), ...lineCache.values()];
}
