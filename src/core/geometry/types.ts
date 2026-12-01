/**
 * [3D BIM Dev] 幾何工廠輸出型別（純 TS，只依賴 three）。
 * 所有 BufferGeometry 已換算為渲染單位（mm × SCALE，1 unit = 1000 mm）。
 */
import type { BufferGeometry, Matrix4 } from 'three';

/**
 * 著色角色。實際色值由 `materials.ts#resolveRoleColor` 依配色模式與管種決定；
 * 'pending' 為「尺寸待人類確認」的示意包絡（半透明＋虛線），不是實物外形。
 */
export type GeoRole =
  | 'body' // 管體／配件本體（依 EMT／RSG 與配色模式上色）
  | 'thread' // 螺紋區
  | 'insulator' // 絕緣蓋
  | 'support' // 鍍鋅支撐鋼材（C 型鋼、線槽、管夾）
  | 'sheet' // 薄板金具（板厚未載 → 以零厚度雙面平面表示）
  | 'box' // 鋼板箱體（KOG）
  | 'ex-body' // 防爆鑄件
  | 'pending'; // 待確認示意包絡

export interface GeoPiece {
  role: GeoRole;
  geometry: BufferGeometry;
  /** 重複件（子桁、管夾…）以 InstancedMesh 繪製 */
  instances?: readonly Matrix4[];
  /** 覆寫色（機台等不依配色模式的物件） */
  color?: string;
}

/** 因尺寸未載於型錄、需人類確認而「未建模」或「僅以包絡示意」的子特徵 */
export interface PendingFeature {
  key: string;
  /** 中文說明（顯示於 Inspector 待確認徽章） */
  label: string;
  /** 處理方式：'omitted' 完全不建模；'envelope' 以已確認尺寸畫半透明包絡 */
  handling: 'omitted' | 'envelope';
}

export interface PartGeometry {
  pieces: GeoPiece[];
  /** 細節線（孔位、吊桿軸線等），單位已換算 */
  lines?: BufferGeometry;
  pending: PendingFeature[];
  /** 建模說明（近似處理、借用的型錄值等） */
  notes: string[];
}
