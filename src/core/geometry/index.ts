/**
 * [3D BIM Dev] 幾何工廠公開出口（純 TS，禁止 React）。
 * `buildPartGeometry(spec)` 依 PartSpec.kind 分派；回傳的 pending 清單即 Inspector 的「待確認」徽章內容。
 */
import { getPart } from '../../data/catalog';
import type { PartKind, PartSpec } from '../../types';
import { buildPullBox, buildSth1 } from './boxes';
import { FITTING_BUILDERS } from './fittings';
import { buildChannel, buildChannelClamp, buildChannelNut, buildHangerBolt, buildHangerFitting, buildTrapezeHanger } from './supports';
import { buildCableRack, buildPipeRackClip, buildRackBracket } from './tray';
import type { PartGeometry } from './types';

export * from './types';
export * from './primitives';
export * from './materials';
export * from './conduit';
export * from './fittings';
export * from './boxes';
export * from './supports';
export * from './tray';
export * from './equipment';
export * from './scene';

const BUILDERS: Record<PartKind, (spec: PartSpec) => PartGeometry> = {
  ...FITTING_BUILDERS,
  'ex-junction-box': buildSth1,
  'pull-box': buildPullBox,
  channel: (s) => buildChannel(s),
  'channel-clamp': buildChannelClamp,
  'hanger-bolt': (s) => buildHangerBolt(s),
  'hanger-fitting': buildHangerFitting,
  'channel-nut': buildChannelNut,
  'trapeze-hanger': buildTrapezeHanger,
  'cable-rack': buildCableRack,
  'rack-conduit-bracket': (s) => {
    // 上緣金具需要 QR 親桁高；以場景使用的 QR30 斷面（親桁共通）
    const rack = getPart('negurosu-QR30');
    const { clipMount: _m, ...g } = buildRackBracket(s, rack);
    return g;
  },
  'pipe-rack-clip': (s) => buildPipeRackClip(s),
};

const cache = new Map<string, PartGeometry>();

/** 依 PartSpec 建立幾何（以 id 快取；回傳物件為共用，請勿修改） */
export function buildPartGeometry(spec: PartSpec): PartGeometry {
  let g = cache.get(spec.id);
  if (!g) {
    const b = BUILDERS[spec.kind];
    g = b(spec);
    if (spec.approximate) g = { ...g, notes: [...g.notes, `近似：${spec.approximate.reason}`] };
    cache.set(spec.id, g);
  }
  return g;
}
