/** Catalog 單一資料來源（SSOT）。 */
import type { BenderShoeSpec, ConduitSizeId, ConduitSpec, PartSpec } from '../../types';
import { BENDER_SHOES } from './benders';
import { EMT_CONDUITS, RSG_CONDUITS } from './conduits';
import { EX_PARTS } from './explosionProof';
import { FITTING_PARTS } from './fittings';
import { PULL_BOX_PARTS } from './pullBoxes';
import { SUPPORT_PARTS } from './supports';
import { TRAY_PARTS } from './tray';

export { PART_DIM_KEYS } from './dimKeys';
export { BENDER_SHOES };

export const CONDUITS: readonly ConduitSpec[] = [...EMT_CONDUITS, ...RSG_CONDUITS];

export const PARTS: readonly PartSpec[] = [
  ...FITTING_PARTS,
  ...EX_PARTS,
  ...SUPPORT_PARTS,
  ...TRAY_PARTS,
  ...PULL_BOX_PARTS,
];

const conduitById = new Map<string, ConduitSpec>(CONDUITS.map((c) => [c.id, c]));
const partById = new Map<string, PartSpec>(PARTS.map((p) => [p.id, p]));
const shoeBySize = new Map<string, BenderShoeSpec>(BENDER_SHOES.map((s) => [s.size, s]));

/** 依管徑 ID 取管材；未知 ID 拋出錯誤。 */
export function getConduit(id: ConduitSizeId | string): ConduitSpec {
  const c = conduitById.get(id);
  if (!c) throw new Error(`Unknown conduit size: ${id}`);
  return c;
}

/** 依零件 ID 取規格；未知 ID 拋出錯誤。 */
export function getPart(id: string): PartSpec {
  const p = partById.get(id);
  if (!p) throw new Error(`Unknown part id: ${id}`);
  return p;
}

/** 依管徑取 CACTUS 鞋模。只有 RSG 有鞋模；EMT 不現場彎管（Gate 1 決議 1），傳入 E 系列會拋出錯誤。 */
export function getShoeForSize(size: ConduitSizeId | string): BenderShoeSpec {
  const s = shoeBySize.get(size);
  if (!s) throw new Error(`No bender shoe for size: ${size} (EMT is never field-bent)`);
  return s;
}

/** 不拋錯的查詢版本（UI 可用來判斷存在與否）。 */
export function findPart(id: string): PartSpec | undefined {
  return partById.get(id);
}
