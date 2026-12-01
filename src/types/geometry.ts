import type { Deg, Dir3, Mm, SourceRef, TriName, Vec3Mm, Zone } from './common';
import type { ConduitSizeId, ConduitSystem } from './catalog';

/**
 * 端口局部座標（Port Local Frame）。相接時：A.normal = −B.normal、up 對齊，
 * 對位誤差需 < 0.01 mm（snapping 引擎驗收門檻）。
 */
export interface PortFrame {
  id: string;
  positionMm: Vec3Mm;
  /** 朝外法向量（單位向量） */
  normal: Dir3;
  up: Dir3;
  nominalSize?: ConduitSizeId;
  system?: ConduitSystem | 'ANY';
  label?: TriName;
}

/** 軸對齊方塊（mm），min ≤ max */
export interface AabbMm {
  min: Vec3Mm;
  max: Vec3Mm;
}

/** 動態淨空量體 */
export type ClearanceVolume =
  | { kind: 'box'; id: string; label: TriName; aabb: AabbMm }
  | {
      kind: 'door-swing';
      id: string;
      label: TriName;
      /** 鉸鏈軸心（底端）位置 */
      hingeMm: Vec3Mm;
      /** 門寬＝掃掠半徑 */
      radiusMm: Mm;
      heightMm: Mm;
      /** 關門時門板方向（自鉸鏈指向門端） */
      closedDir: Dir3;
      sweepDeg: Deg;
    };

/** 安全距離包絡（例：化學管外徑外擴 150mm） */
export interface KeepoutMargin {
  marginMm: Mm;
  ruleKey: string;
}

export type EquipmentKind = 'LCP' | 'CDS' | 'VMB_RACK' | 'TANK';

/** 機台的一個實體方塊組成（機台局部座標，原點＝機台外形 min 角） */
export interface SolidPart {
  id: string;
  label: TriName;
  aabb: AabbMm;
  /** 是否為可選特徵（例：CDS 排氣立管） */
  optionalFeature?: string;
}

export interface EquipmentSpec {
  id: string;
  kind: EquipmentKind;
  names: TriName;
  /** 外形包絡 W(X)×D(Z)×H(Y) */
  sizeMm: { w: Mm; d: Mm; h: Mm };
  solids: readonly SolidPart[];
  /** 機台局部座標下的端口 */
  ports: readonly PortFrame[];
  clearances: readonly ClearanceVolume[];
  optionalFeatures?: readonly { key: string; label: TriName; defaultOn: boolean }[];
  sourceRef: SourceRef;
}

export type SceneId = 'NX-4200' | 'NX-3600' | 'EX-4200' | 'EX-3600';

export interface EquipmentPlacement {
  /** 場景中的機台編號（例 'VMB-01'）；端口引用格式 `<instanceId>/<portId>` */
  instanceId: string;
  /** 對應 src/data/equipment 的 EquipmentSpec.id（同型機台共用，例 VMB-01／02 皆為 'vmb-rack-f23p2'） */
  equipmentId: string;
  /** 機台局部原點在世界座標的位置 */
  originMm: Vec3Mm;
  /** 繞 +Y 旋轉（0/90/180/270） */
  rotationYDeg: 0 | 90 | 180 | 270;
  /** 此場景中機台所在區域（覆寫場景預設） */
  zone?: Zone;
}

export type RackTierKind = 'electrical' | 'utility' | 'exhaust' | 'chemical';

/** 管架上的障礙管（沿 X 方向直管） */
export interface ObstaclePipe {
  id: string;
  label: TriName;
  /** 依 palette 鍵上色 */
  paletteKey: 'chemical' | 'gas' | 'water' | 'exhaust';
  odMm: Mm;
  centerYMm: Mm;
  centerZMm: Mm;
  xFromMm: Mm;
  xToMm: Mm;
  keepout?: KeepoutMargin;
}

export interface RackTier {
  kind: RackTierKind;
  /** 吊架橫擔頂面高度 */
  trapezeTopYMm: Mm;
  zFromMm: Mm;
  zToMm: Mm;
}

export interface SceneConfig {
  id: SceneId;
  names: TriName;
  roomMm: { w: Mm; d: Mm; h: Mm };
  floorTileMm: Mm;
  /** 場景預設區域 */
  zone: Zone;
  /**
   * EX 場景區界牆（Gate 1 第 4 輪）：牆體 X ∈ [xMm − thicknessMm, xMm]，
   * 牆外（X < xMm − thicknessMm）為非防爆區；穿牆處必須有密封接頭。
   */
  boundaryWall?: { xMm: Mm; thicknessMm: Mm };
  placements: readonly EquipmentPlacement[];
  tiers: readonly RackTier[];
  obstacles: readonly ObstaclePipe[];
  /** 吊架 X 間距 */
  trapezeSpacingMm: Mm;
  /** 非防爆場景才有 QR 線槽 */
  cableRack?: { partId: string; bottomYMm: Mm; zFromMm: Mm; xFromMm: Mm; xToMm: Mm };
  sourceRef: SourceRef;
}
