/**
 * 4 個場景配置（Gate 1 第 3、4 輪決議）。
 * 全部座標為教學假設值，依 docs/SCENE_LAYOUT_ASSUMPTIONS.md；機台實寸由 src/data/equipment 提供。
 */
import type { EquipmentPlacement, ObstaclePipe, RackTier, SceneConfig, SceneId, SourceRef } from '../../types';

const ASSUMPTION: SourceRef = {
  kind: 'design-assumption',
  confidence: 'assumption',
  specRef: 'docs/SCENE_LAYOUT_ASSUMPTIONS.md',
};

/** 機台規格 ID（由 3D BIM Dev 在 src/data/equipment 實作） */
export const EQUIPMENT_IDS = {
  LCP: 'lcp-nitto-700',
  CDS: 'cds-dual-drum',
  VMB: 'vmb-rack-f23p2',
  TANK: 'tank-bund',
} as const;

const ROOM_W = 6600;
const ROOM_H = 6400;

/** 房內機台（4 個場景共用 X 排列；§1） */
const inRoomPlacements: readonly EquipmentPlacement[] = [
  { instanceId: 'CDS-01', equipmentId: EQUIPMENT_IDS.CDS, originMm: { x: 1100, y: 0, z: 50 }, rotationYDeg: 0 },
  { instanceId: 'VMB-01', equipmentId: EQUIPMENT_IDS.VMB, originMm: { x: 3300, y: 0, z: 0 }, rotationYDeg: 0 },
  { instanceId: 'VMB-02', equipmentId: EQUIPMENT_IDS.VMB, originMm: { x: 4446, y: 0, z: 0 }, rotationYDeg: 0 },
  { instanceId: 'TANK-01', equipmentId: EQUIPMENT_IDS.TANK, originMm: { x: 5550, y: 0, z: 100 }, rotationYDeg: 0 },
];

/** 三層管架（§2；化學層吊架頂 3550 為實際值，其餘為視覺配置） */
const tiers: readonly RackTier[] = [
  { kind: 'chemical', trapezeTopYMm: 3550, zFromMm: 1100, zToMm: 1650 },
  { kind: 'utility', trapezeTopYMm: 4200, zFromMm: 1100, zToMm: 1650 },
  { kind: 'electrical', trapezeTopYMm: 4500, zFromMm: 1100, zToMm: 1650 },
];

const CHEM_KEEPOUT = { marginMm: 150, ruleKey: 'chemicalClearanceMm' } as const;

function obstacles(xFrom: number, xTo: number): ObstaclePipe[] {
  return [
    { id: 'chem-acid', label: { zhTW: '酸主幹管', ja: '酸メイン配管', en: 'Acid Header' }, paletteKey: 'chemical', odMm: 90, centerYMm: 3595, centerZMm: 1300, xFromMm: xFrom, xToMm: xTo, keepout: CHEM_KEEPOUT },
    { id: 'chem-alkali', label: { zhTW: '鹼主幹管', ja: 'アルカリメイン配管', en: 'Alkali Header' }, paletteKey: 'chemical', odMm: 90, centerYMm: 3595, centerZMm: 1450, xFromMm: xFrom, xToMm: xTo, keepout: CHEM_KEEPOUT },
    { id: 'exhaust-main', label: { zhTW: '主排氣風管', ja: 'メイン排気ダクト', en: 'Main Exhaust Duct' }, paletteKey: 'exhaust', odMm: 250, centerYMm: 3900, centerZMm: 740, xFromMm: xFrom, xToMm: xTo },
    { id: 'upw', label: { zhTW: '純水 UPW', ja: '超純水 UPW', en: 'UPW' }, paletteKey: 'water', odMm: 60, centerYMm: 4230, centerZMm: 1300, xFromMm: xFrom, xToMm: xTo },
    { id: 'n2', label: { zhTW: '氮氣 N2', ja: '窒素 N2', en: 'N2' }, paletteKey: 'gas', odMm: 48, centerYMm: 4224, centerZMm: 1450, xFromMm: xFrom, xToMm: xTo },
  ];
}

function nxScene(id: Extract<SceneId, `NX-${string}`>, depth: number): SceneConfig {
  return {
    id,
    names: { zhTW: `非防爆化學室（深 ${depth}）`, ja: `非防爆薬液室（奥行 ${depth}）`, en: `Non-Hazardous Chemical Room (D${depth})` },
    roomMm: { w: ROOM_W, d: depth, h: ROOM_H },
    floorTileMm: 600,
    zone: 'NX',
    placements: [
      { instanceId: 'LCP-01', equipmentId: EQUIPMENT_IDS.LCP, originMm: { x: 200, y: 0, z: 50 }, rotationYDeg: 0 },
      ...inRoomPlacements,
    ],
    tiers,
    obstacles: obstacles(0, ROOM_W),
    trapezeSpacingMm: 1500,
    cableRack: { partId: 'negurosu-QR30', bottomYMm: 4500, zFromMm: 1100, xFromMm: 200, xToMm: 6400 },
    sourceRef: ASSUMPTION,
  };
}

function exScene(id: Extract<SceneId, `EX-${string}`>, depth: number): SceneConfig {
  return {
    id,
    names: { zhTW: `防爆化學室（深 ${depth}）`, ja: `防爆薬液室（奥行 ${depth}）`, en: `Hazardous Chemical Room (D${depth})` },
    roomMm: { w: ROOM_W, d: depth, h: ROOM_H },
    floorTileMm: 600,
    zone: 'EX',
    boundaryWall: { xMm: 0, thicknessMm: 150 },
    placements: [
      // 電箱不在防爆房內（第 4 輪決議）：LCP 位於左牆外非防爆區
      { instanceId: 'LCP-01', equipmentId: EQUIPMENT_IDS.LCP, originMm: { x: -1050, y: 0, z: 50 }, rotationYDeg: 0, zone: 'NX' },
      ...inRoomPlacements,
    ],
    tiers,
    obstacles: obstacles(0, ROOM_W),
    trapezeSpacingMm: 1500,
    sourceRef: ASSUMPTION,
  };
}

export const SCENES: Readonly<Record<SceneId, SceneConfig>> = {
  'NX-4200': nxScene('NX-4200', 4200),
  'NX-3600': nxScene('NX-3600', 3600),
  'EX-4200': exScene('EX-4200', 4200),
  'EX-3600': exScene('EX-3600', 3600),
};

export function getScene(id: SceneId): SceneConfig {
  return SCENES[id];
}
