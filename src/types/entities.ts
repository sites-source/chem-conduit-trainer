import type { Deg, Dir3, Mm, Vec3Mm } from './common';
import type { ConduitSizeId } from './catalog';

/** 玩家在場景中放置的零件 */
export interface PlacedPart {
  type: 'part';
  uid: string;
  partId: string;
  positionMm: Vec3Mm;
  /** 歐拉角（度，XYZ 順序） */
  rotationDeg: Vec3Mm;
  /** 裁切長度（C 型鋼、全ねじボルト等長料；未指定＝型錄定尺） */
  lengthMm?: Mm;
  /** 依附對象（例：管夾依附的 C 型鋼 uid） */
  attachedTo?: string;
  /** 線槽夾持位置（Gate 1 R5：上緣 QRPS1／QRPV1；下緣 K10L＝公司實務作法） */
  rackClampSide?: 'top' | 'bottom';
}

/** 電線管路段：直管或彎管（RSG 才有現場彎管） */
export type RunSegment =
  | { kind: 'straight'; lengthMm: Mm }
  | {
      kind: 'bend';
      angleDeg: Deg;
      /** 中心彎曲半徑，必須等於鞋模 R */
      radiusMm: Mm;
      shoeId: string;
      /** 彎曲方向（相對目前前進方向的單位向量，垂直於前進方向） */
      towardDir: Dir3;
    }
  | {
      /** EMT 成品 90° 彎頭（DS03） */
      kind: 'factory-bend';
      partId: string;
      towardDir: Dir3;
    };

export interface ConduitRun {
  type: 'run';
  uid: string;
  size: ConduitSizeId;
  startMm: Vec3Mm;
  /** 起始前進方向 */
  startDir: Dir3;
  segments: readonly RunSegment[];
  startPortRef?: string;
  endPortRef?: string;
}

export type PlacedEntity = PlacedPart | ConduitRun;
