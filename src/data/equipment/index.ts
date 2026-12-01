/**
 * [3D BIM Dev] T2-4 機台規格（EquipmentSpec）。id 與 src/data/scenes 的 EQUIPMENT_IDS 一致。
 * 局部座標原點＝機台外形 min 角（對應場景 placement.originMm）；+X 寬、+Y 高、+Z 朝操作側。
 *
 * 出處：
 * - LCP：日東 E40-716B 700×1600×400（次級，Gate 1 Q20）
 * - CDS：Foresight CDU 1848×914×2242（官方 datasheet，Gate 1 R10）；控制盒／三色燈為教學示意（design-assumption）
 * - VMB RACK：公司圖面 F23P2 CDS-FB1S-01（框架讀圖值）；上下箱體為圖面比例估算模擬值（SCENE_LAYOUT §1.1）
 * - TANK：防溢堤 900×800×300、槽 Ø600×700（design-assumption）
 * 端口：SCENE_LAYOUT_ASSUMPTIONS §3 換算為機台局部座標（design-assumption）。
 */
import type { AabbMm, ClearanceVolume, EquipmentSpec, PortFrame, SolidPart, TriName } from '../../types';
import { EQUIPMENT_IDS } from '../scenes';

const aabb = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): AabbMm => ({
  min: { x: x0, y: y0, z: z0 },
  max: { x: x1, y: y1, z: z1 },
});
const solid = (id: string, zhTW: string, ja: string, en: string, box: AabbMm, optionalFeature?: string): SolidPart => ({
  id,
  label: { zhTW, ja, en },
  aabb: box,
  ...(optionalFeature ? { optionalFeature } : {}),
});
const UP_Y = { x: 0, y: 1, z: 0 };
const UP_Z = { x: 0, y: 0, z: 1 };
const port = (id: string, label: TriName, x: number, y: number, z: number, normal: PortFrame['normal'], up: PortFrame['up']): PortFrame => ({
  id,
  positionMm: { x, y, z },
  normal,
  up,
  system: 'ANY',
  label,
});

// ───────── LCP ─────────
export const LCP_NITTO_700: EquipmentSpec = {
  id: EQUIPMENT_IDS.LCP,
  kind: 'LCP',
  names: { zhTW: '現場控制盤 LCP（700×400×1600）', ja: '自立制御盤 LCP', en: 'Local Control Panel (LCP)' },
  sizeMm: { w: 700, d: 400, h: 1600 },
  solids: [solid('cabinet', '盤體', '盤本体', 'Cabinet', aabb(0, 0, 0, 700, 1600, 400))],
  ports: [port('top-out', { zhTW: '電氣出線（頂板）', ja: '電気出線（天板）', en: 'Electrical outlet (roof)' }, 350, 1600, 200, UP_Y, UP_Z)],
  clearances: [],
  sourceRef: {
    kind: 'catalog',
    confidence: 'secondary',
    url: 'https://jp.misumi-ec.com/vona2/maker/nitto-kogyo/ie_box/E1511000000/',
    doc: '日東工業 E40-716B 片扉 700×1600×400（經銷商摘要）',
    specRef: 'REAL_ASSET_SPECS §6；research/T0-2 §3；Gate 1 Q20',
    note: '端口位置為 SCENE_LAYOUT_ASSUMPTIONS §3 教學假設值',
  },
};

// ───────── CDS ─────────
/** 本體頂面高度（頂部控制盒／三色燈置於 2042–2242 之間，教學示意） */
const CDS_BODY_H = 2042;
export const CDS_DUAL_DRUM: EquipmentSpec = {
  id: EQUIPMENT_IDS.CDS,
  kind: 'CDS',
  names: { zhTW: '雙桶化學品供應櫃 CDS', ja: '薬液供給装置 CDS（2 ドラム）', en: 'Chemical Dispense System (dual drum)' },
  sizeMm: { w: 1848, d: 914, h: 2242 },
  solids: [
    solid('cabinet', '櫃體（雙開前門）', '筐体（両開き前扉）', 'Cabinet (double front doors)', aabb(0, 0, 0, 1848, CDS_BODY_H, 914)),
    solid('control-box', '頂部控制盒（教學示意）', '天部制御ボックス（教育用イメージ）', 'Top control box (illustrative)', aabb(1400, CDS_BODY_H, 100, 1800, 2242, 500)),
    solid('tower-light', '三色燈塔（教學示意）', '3 色シグナルタワー（教育用イメージ）', 'Signal tower (illustrative)', aabb(1220, CDS_BODY_H, 170, 1280, 2242, 230)),
    solid('exhaust', '頂部排氣立管 Ø152（6"）', '排気立上り Ø152（6"）', 'Exhaust riser Ø152 (6")', aabb(324, 2242, 614, 476, 3900, 766), 'exhaust'),
  ],
  ports: [port('top-entry', { zhTW: '電氣入線（頂部控制盒）', ja: '電気入線（天部制御ボックス）', en: 'Electrical entry (top control box)' }, 1600, 2242, 250, UP_Y, UP_Z)],
  clearances: [
    {
      kind: 'box',
      id: 'drum-cart',
      label: { zhTW: '前方換桶淨空 900', ja: 'ドラム交換スペース 900', en: 'Drum cart clearance 900' },
      aabb: aabb(0, 0, 914, 1848, CDS_BODY_H, 1814),
    },
  ],
  optionalFeatures: [{ key: 'exhaust', label: { zhTW: '頂部排氣 6"', ja: '天部排気 6"', en: 'Top exhaust 6"' }, defaultOn: true }],
  sourceRef: {
    kind: 'catalog',
    confidence: 'official',
    url: 'https://foresighttech.com/storage/2025/10/Foresight-Technologies-CDU-Datasheet.pdf',
    doc: 'Foresight CDU datasheet：72.75"W×36"D×88.25"H',
    specRef: 'REAL_ASSET_SPECS §6；Gate 1 R10；SCENE_LAYOUT §1、§1.2',
    note: '外形為官方值；本體頂 2042、控制盒、三色燈、換桶淨空 900、排氣立管位置（接主排氣中心 Y3900）為教學假設值',
  },
};

// ───────── VMB RACK（公司圖面 F23P2）─────────
/** 框架構材高度（讀圖值：頂 2400、上段 600、中段兩支間距 190、地面至中段 1200、下段 500） */
const FRAME_Z0 = 100;
const FRAME_Z1 = 141;
const W_VMB = 846;
const POST = 21; // (846−804)/2
const beam = (id: string, zh: string, y0: number, y1: number, member: string) =>
  solid(id, `${zh}（${member}）`, `${zh}（${member}）`, `${id} (${member})`, aabb(POST, y0, FRAME_Z0, W_VMB - POST, y1, FRAME_Z1));
const doorSwing = (id: string, zh: string, hingeX: number, hingeY: number, hingeZ: number, r: number, h: number): ClearanceVolume => ({
  kind: 'door-swing',
  id,
  label: { zhTW: `${zh}開門淨空（半徑 ${r}，90°）`, ja: `${zh}扉開閉スペース`, en: `${id} door swing` },
  hingeMm: { x: hingeX, y: hingeY, z: hingeZ },
  radiusMm: r,
  heightMm: h,
  closedDir: { x: 1, y: 0, z: 0 },
  // 左鉸鏈、門向操作側（+Z）開：closedDir +X 繞 +Y 右手定則旋轉 −90°（與 core/collision 約定一致）
  sweepDeg: -90,
});

export const VMB_RACK_F23P2: EquipmentSpec = {
  id: EQUIPMENT_IDS.VMB,
  kind: 'VMB_RACK',
  names: { zhTW: 'VMB RACK（F23P2 框架＋上下箱）', ja: 'VMB ラック（F23P2）', en: 'VMB Rack (F23P2 frame + boxes)' },
  sizeMm: { w: W_VMB, d: 401, h: 2400 },
  solids: [
    solid('post-left', '左立柱（41×20×2t 低腳雙併 C 型鋼）', '左支柱', 'Left post', aabb(0, 5, FRAME_Z0, POST, 2400, FRAME_Z1)),
    solid('post-right', '右立柱（41×20×2t 低腳雙併 C 型鋼）', '右支柱', 'Right post', aabb(W_VMB - POST, 5, FRAME_Z0, W_VMB, 2400, FRAME_Z1)),
    beam('beam-ground', '地面橫桿', 0, 41, '41×41×2t'),
    beam('beam-low', '下段橫桿', 480, 500, '41×20×2t 雙併'),
    beam('beam-mid-1', '中段橫桿 1', 1159, 1200, '41×41×2t'),
    beam('beam-mid-2', '中段橫桿 2', 1349, 1390, '41×41×2t'),
    beam('beam-upper', '上段橫桿', 1780, 1800, '41×20×2t 雙併'),
    beam('beam-top', '頂部橫桿', 2359, 2400, '41×41×2t'),
    solid('foot-left', '左腳座底板 5t（41×140）', '左ベースプレート', 'Left base plate', aabb(0, 0, 50.5, 41, 5, 190.5)),
    solid('foot-right', '右腳座底板 5t（41×140）', '右ベースプレート', 'Right base plate', aabb(W_VMB - 41, 0, 50.5, W_VMB, 5, 190.5)),
    solid('tie-left', '頂部方鋼 75×75（接背牆）', '頂部角鋼管 75×75', 'Top tie 75×75 (to wall)', aabb(0, 2325, 0, 75, 2400, FRAME_Z0)),
    solid('tie-right', '頂部方鋼 75×75（接背牆）', '頂部角鋼管 75×75', 'Top tie 75×75 (to wall)', aabb(W_VMB - 75, 2325, 0, W_VMB, 2400, FRAME_Z0)),
    solid('box-upper', '上箱（閥箱，模擬 710×510×250）', '上部ボックス（模擬）', 'Upper valve box (simulated)', aabb(68, 1650, FRAME_Z1, 778, 2160, 391)),
    solid('box-lower', '下箱（附門，模擬 620×930×260）', '下部ボックス（模擬）', 'Lower box (simulated)', aabb(113, 130, FRAME_Z1, 733, 1060, 401)),
  ],
  ports: [
    port('upper-entry-right', { zhTW: '上箱電管入線（右側面）', ja: '上部ボックス入線（右側面）', en: 'Upper box entry (right)' }, 778, 1900, 266, { x: 1, y: 0, z: 0 }, UP_Y),
    port('upper-entry-left', { zhTW: '上箱電管入線（左側面）', ja: '上部ボックス入線（左側面）', en: 'Upper box entry (left)' }, 68, 1900, 266, { x: -1, y: 0, z: 0 }, UP_Y),
    port('lower-entry-right', { zhTW: '下箱電管入線（右側面）', ja: '下部ボックス入線（右側面）', en: 'Lower box entry (right)' }, 733, 900, 271, { x: 1, y: 0, z: 0 }, UP_Y),
    port('lower-entry-left', { zhTW: '下箱電管入線（左側面）', ja: '下部ボックス入線（左側面）', en: 'Lower box entry (left)' }, 113, 900, 271, { x: -1, y: 0, z: 0 }, UP_Y),
  ],
  clearances: [doorSwing('box-upper', '上箱', 68, 1650, 391, 710, 510), doorSwing('box-lower', '下箱', 113, 130, 401, 620, 930)],
  sourceRef: {
    kind: 'company-drawing',
    confidence: 'company',
    doc: 'F23P2 LB1 SUPPORT 製作圖（發包圖版）VMB RACK 圖框 CDS-FB1S-01；docs/reference/F23P2_LB1_SUPPORT_VMB_RACK.pdf',
    specRef: 'REAL_ASSET_SPECS §7B；SCENE_LAYOUT §1、§1.1、§3',
    note: '框架為讀圖值（立柱 X 寬 21、橫桿高度依 600／190／1200／500 標註，構材斷面方向為推論）；上下箱體、左鉸鏈、開門淨空與端口為 design-assumption 模擬值',
  },
};

// ───────── TANK ─────────
export const TANK_BUND: EquipmentSpec = {
  id: EQUIPMENT_IDS.TANK,
  kind: 'TANK',
  names: { zhTW: '化學緩衝槽＋防溢堤', ja: '薬液バッファタンク＋防液堤', en: 'Buffer Tank + Bund' },
  sizeMm: { w: 900, d: 800, h: 700 },
  solids: [
    solid('bund', '防溢堤 900×800×300', '防液堤', 'Bund 900×800×300', aabb(0, 0, 0, 900, 300, 800)),
    solid('tank', '槽體 Ø600×700', 'タンク本体 Ø600×700', 'Tank Ø600×700', aabb(150, 0, 100, 750, 700, 700)),
  ],
  ports: [port('level-gauge', { zhTW: '液位計接線（槽體側面，配 SFD）', ja: '液面計配線口（側面）', en: 'Level gauge wiring (side)' }, 150, 500, 400, { x: -1, y: 0, z: 0 }, UP_Y)],
  clearances: [],
  sourceRef: {
    kind: 'design-assumption',
    confidence: 'assumption',
    specRef: 'SCENE_LAYOUT_ASSUMPTIONS §1、§3；Gate 1 Q21',
    note: '槽容量 ≈198 L ≤ 堤容積 216 L ÷ 1.1；無獨立型錄',
  },
};

export const EQUIPMENT: readonly EquipmentSpec[] = [LCP_NITTO_700, CDS_DUAL_DRUM, VMB_RACK_F23P2, TANK_BUND];

const byId = new Map(EQUIPMENT.map((e) => [e.id, e]));

export function getEquipment(id: string): EquipmentSpec {
  const e = byId.get(id);
  if (!e) throw new Error(`Unknown equipment id: ${id}`);
  return e;
}

/** 渲染樣式（形狀＋色票鍵）；不在表中的 solid 以方塊＋機台本體色繪製 */
export type SolidShape = 'box' | 'cylinder-y' | 'open-box';
export type SolidColorKey = 'pp' | 'sus' | 'frame' | 'signal' | 'exhaust';

export const SOLID_STYLE: Readonly<Record<string, Readonly<Record<string, { shape: SolidShape; color: SolidColorKey }>>>> = {
  [EQUIPMENT_IDS.LCP]: { cabinet: { shape: 'box', color: 'sus' } },
  [EQUIPMENT_IDS.CDS]: {
    cabinet: { shape: 'box', color: 'pp' },
    'control-box': { shape: 'box', color: 'sus' },
    'tower-light': { shape: 'cylinder-y', color: 'signal' },
    exhaust: { shape: 'cylinder-y', color: 'exhaust' },
  },
  [EQUIPMENT_IDS.VMB]: { 'box-upper': { shape: 'box', color: 'pp' }, 'box-lower': { shape: 'box', color: 'pp' } },
  [EQUIPMENT_IDS.TANK]: { bund: { shape: 'open-box', color: 'sus' }, tank: { shape: 'cylinder-y', color: 'pp' } },
};
