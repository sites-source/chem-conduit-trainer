/**
 * [3D BIM Dev] PartSpec.kind → 幾何建構器分派（快取）。
 */
import { getPart } from '../../data/catalog';
import type { PartKind, PartSpec } from '../../types';
import { buildPullBox, buildSth1 } from './boxes';
import { FITTING_BUILDERS } from './fittings';
import { buildChannel, buildChannelClamp, buildChannelNut, buildHangerBolt, buildHangerFitting, buildTrapezeHanger } from './supports';
import { buildCableRack, buildPipeRackClip, buildRackBracket } from './tray';
import type { PartGeometry } from './types';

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
