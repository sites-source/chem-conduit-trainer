/**
 * 各 PartKind 的「必填」實寸鍵（單位一律 mm；數量一律放 PartSpec.counts，不放 dims）。
 * 幾何工廠依 kind 讀取 dims；資料檔可另加「選填」鍵（見各 kind 註解）。
 * 規則：REAL_ASSET_SPECS 中標「⚠ 未確認」的尺寸不得出現在 dims 中；
 * 缺漏的尺寸在各資料檔以 `missingDims` 註解列出。
 */
import type { PartKind } from '../../types';

export const PART_DIM_KEYS: Record<PartKind, readonly string[]> = {
  /**
   * 厚鋼カップリング（Panasonic DF11）。外形為單純圓筒。
   * - odMm：外徑 φD
   * - lengthMm：全長 L
   * 缺：內螺紋長（⚠ 未確認）
   */
  'rsg-coupling': ['odMm', 'lengthMm'],

  /**
   * 厚鋼ロックナット（Panasonic DF12）。
   * - thicknessMm：板厚 t
   * - notchWidthMm：缺口寬 E
   * 選填（依形狀擇一，幾何以「哪個鍵存在」判斷形狀）：
   * - acrossFlatsMm：六角型對邊寬＝型錄 D（Gate 1 Q13 決議：D＝對邊）
   * - gearOdMm：歯車型外徑＝型錄 D；gearRootDiaMm：歯車型 φA
   */
  'rsg-locknut': ['thicknessMm', 'notchWidthMm'],

  /**
   * 厚鋼ブッシング（DFZ14 金屬／DFZ15 キャップ付絶縁）。
   * - lugOdMm：凸耳外接徑 A
   * - headOdMm：頭部徑 φD
   * - heightMm：總高（DFZ15＝H2 含絕緣蓋；DFZ14＝H）
   * - boreMm：內徑 φd
   * 選填：bodyHeightMm（DFZ15 本體高 H1）
   */
  'rsg-bushing': ['lugOdMm', 'headOdMm', 'heightMm', 'boreMm'],

  /**
   * 厚鋼ノーマルベンド 90°（Panasonic DF13，兩端外螺紋）。
   * - conduitOdMm：管外徑 φD
   * - centerRadiusMm：中心彎曲半徑 R
   * - legLengthMm：直腳長 L2（彎曲終點到管口）
   * - threadLengthMm：螺紋長 L1
   * - overallLengthMm：一端管口到另一腳中心線 L（＝R＋L2）
   */
  'rsg-normal-bend': ['conduitOdMm', 'centerRadiusMm', 'legLengthMm', 'threadLengthMm', 'overallLengthMm'],

  /**
   * ねじなしカップリング（Panasonic DS01，止めねじ式）。
   * - boreMm：套入管內徑 φd
   * - lengthMm：全長 L
   * - wallMm：壁厚 t
   * - odMm：外徑（計算值 d＋2t）
   * 選填：setScrewPitchMm（止めねじ間距 L2）、counts.setScrews（止めねじ數）
   */
  'emt-coupling': ['boreMm', 'lengthMm', 'wallMm', 'odMm'],

  /**
   * ねじなしボックスコネクタ アースコネ（Panasonic DS02，箱側為 C 系列外螺紋）。
   * - boreMm：管側內徑 φD
   * - threadLengthMm：螺紋端長 L1
   * - sleeveLengthMm：管側套筒長 L2
   * - threadOdMm：おねじ外徑（＝C 管外徑）
   * - minBoreMm：通線最小內徑 φd
   * 缺：套筒外徑（⚠ 未確認）
   */
  'emt-box-connector': ['boreMm', 'threadLengthMm', 'sleeveLengthMm', 'threadOdMm', 'minBoreMm'],

  /**
   * ねじなしノーマルベンド 90°（Panasonic DS03，兩端一體式止めねじ套筒）。
   * - boreMm：套筒內徑 φd
   * - centerRadiusMm：中心彎曲半徑 R
   * - legLengthMm：L2
   * - sleeveLengthMm：套筒長 L1
   * - overallLengthMm：L（＝R＋L2）
   * - wallMm：彎管本體壁厚 t（E19 為 1.6，與直管不同）
   * 缺：套筒外徑（圖面無數值）
   */
  'emt-normal-bend': ['boreMm', 'centerRadiusMm', 'legLengthMm', 'sleeveLengthMm', 'overallLengthMm', 'wallMm'],

  /**
   * ねじなしブッシング 管端用（Panasonic DS54）。
   * - heightMm：全高 L
   * - sleeveLengthMm：套筒長 L1
   * - boreMm：承管內徑 φd1
   * - insulatorBoreMm：絕緣口內徑 φd2
   * 缺：外徑（⚠ 未確認）
   */
  'emt-end-bushing': ['heightMm', 'sleeveLengthMm', 'boreMm', 'insulatorBoreMm'],

  /**
   * C 系列ロックナット（Panasonic DS12，薄鋼・ねじなし共用；EMT 入盒用）。
   * 鍵與 rsg-locknut 相同（C19–C39 六角＝acrossFlatsMm；C51 以上歯車＝gearOdMm／gearRootDiaMm）。
   */
  'c-locknut': ['thicknessMm', 'notchWidthMm'],

  /**
   * C 系列ブッシング（DS14xxK 金屬／DS15xxK キャップ付絶縁）。
   * - lugOdMm：A；headOdMm：φD；heightMm：H；boreMm：φd
   */
  'c-bushing': ['lugOdMm', 'headOdMm', 'heightMm', 'boreMm'],

  /**
   * 耐圧防爆シーリングフィッチング（島田 SFT／SFG／SFD）。
   * - bodyOdMm：管部外徑 φD
   * - lengthMm：沿管軸全長 L（兩管口端面間）
   * - maxLateralMm：垂直管軸方向最大外廓
   *   （SFT＝(H) 含注入口凸台最大寬；SFG＝(H) 含圓頂總高；SFD＝H 背面至カバー前端總深）
   * 選填：
   * - counts.closurePlugs（SFT：クローズアッププラグ數，16–28H＝1 斜向注入口；36H 以上＝2，另加正面ダム作業口。
   *   幾何依此值選兩種外形，非任意代碼）
   * - domeDiaMm（SFG φB）、domeSeatHeightMm（SFG A，圖面判讀）
   * - coverDiaMm（SFD 側面カバー φA）
   */
  'seal-fitting': ['bodyOdMm', 'lengthMm', 'maxLateralMm'],

  /**
   * 耐圧防爆接続箱（島田 STH-1）。
   * - bodyWMm：本體長邊（A/B 面）200
   * - bodyDMm：本體短邊（C/D 面）150
   * - heightMm：含蓋總高
   * - footThicknessMm：安裝腳厚
   * - mountPitchAMm／mountPitchBMm：取付穴中心距
   * - mountHoleDiaMm：取付穴徑
   * 選填：bodyToFlangeMm、coverBoltDiaMm（counts.coverBolts）、
   *   counts.hubMaxLong_<G..>／hubMaxShort_<G..>（每面ハブ上限數，長邊 A/B、短邊 C/D）
   */
  'ex-junction-box': ['bodyWMm', 'bodyDMm', 'heightMm', 'footThicknessMm', 'mountPitchAMm', 'mountPitchBMm', 'mountHoleDiaMm'],

  /**
   * ニップル（島田 SNP，兩端外螺紋）。
   * - lengthMm：全長 L
   * - threadLengthMm：螺紋長 S
   * 缺：型錄 φD 為內徑或外徑未確認（⚠），故未收錄
   */
  'ex-nipple': ['lengthMm', 'threadLengthMm'],

  /**
   * ユニオンカップリング（島田 SUM，オス×メス）。
   * - maxOdMm：最大外徑 φC
   * - hexAcrossFlatsMm：六角 B
   * - lengthMm：全長 L
   * 選填：s1Mm／s2Mm（型錄 S1／S2 螺紋長）、phiDMm（型錄 φD）
   */
  'ex-union': ['maxOdMm', 'hexAcrossFlatsMm', 'lengthMm'],

  /**
   * 非防爆プルボックス（日東工業 KOG）。品名＝横×縦×深。
   * - widthMm：横；heightMm：縦；depthMm：深；plateThicknessMm：板厚
   */
  'pull-box': ['widthMm', 'heightMm', 'depthMm', 'plateThicknessMm'],

  /**
   * ダクターチャンネル（ネグロス D1／D2／D1A）。
   * - widthMm：斷面寬；heightMm：斷面高；slotWidthMm：開口；thicknessMm：板厚；lengthMm：定尺
   * 選填（D1A）：backSlotLengthMm、holeDiaMm、holePitchMm、holeEndMm、sideHoleFromBackMm
   * 缺：唇邊回折尺寸（⚠ 未確認）
   */
  channel: ['widthMm', 'heightMm', 'slotWidthMm', 'thicknessMm', 'lengthMm'],

  /**
   * 電線管支持クリップ（ネグロス DC 系列，雙側螺栓）。
   * - heightAboveChannelMm：A（D 型鋼上表面到夾具頂端）
   * - widthMm：B（夾具外寬，沿 D 型鋼方向）
   * - bandWidthMm：夾帶寬（沿管軸，系列共通圖值 32）
   * 缺：帶板厚（⚠ 未確認）
   */
  'channel-clamp': ['heightAboveChannelMm', 'widthMm', 'bandWidthMm'],

  /**
   * 全ねじボルト（ネグロス U-ZW3，W3/8）。
   * - lengthMm：長度
   * 缺：螺紋外徑（W3/8＝9.525 於規格書標 ⚠ 未確認，未收錄）
   */
  'hanger-bolt': ['lengthMm'],

  /**
   * チャンネル中ナット DHN-W3／ハンガー吊り金具 DHU-W3（契約暫用同一 kind，見報告）。
   * - widthMm、lengthMm：平面外形
   * 選填：thicknessMm（DHN 板厚）、holeDiaMm（DHU 孔徑）
   */
  'channel-nut': ['widthMm', 'lengthMm', 'thicknessMm'],
  /** 吊り金具（DHU-W3）：widthMm、lengthMm、holeDiaMm（吊りボルト孔） */
  'hanger-fitting': ['widthMm', 'lengthMm', 'holeDiaMm'],

  /**
   * 吊りサポート用短尺ハンガー（ネグロス D1T□，D1 斷面）。
   * - lengthMm：全長 L
   * - boltPitchMm：吊りボルト孔距 A
   * - rackWidthMm：適用ラック幅
   * - boltHoleDiaMm：吊孔徑
   * - endDistanceMm：孔中心距端
   * - sectionWidthMm／sectionHeightMm／thicknessMm：D1 斷面
   */
  'trapeze-hanger': ['lengthMm', 'boltPitchMm', 'rackWidthMm', 'boltHoleDiaMm', 'endDistanceMm', 'sectionWidthMm', 'sectionHeightMm', 'thicknessMm'],

  /**
   * QR ケーブルラック（ネグロス QR□）。
   * - widthMm：型號寬 W（數字×10）
   * - lengthMm：定尺
   * - sideRailHeightMm／sideRailThicknessMm：親桁高與板厚
   * - upperFlangeMm／lowerFlangeMm：親桁上翼 18／下翼 20（朝內）
   * - rungWidthMm／rungHeightMm／rungThicknessMm：子桁 C 形斷面
   * - rungPitchMm／rungEndMm：子桁ピッチ與端距
   * 缺：親桁段差深度（⚠ 未確認）
   */
  'cable-rack': ['widthMm', 'lengthMm', 'sideRailHeightMm', 'sideRailThicknessMm', 'upperFlangeMm', 'lowerFlangeMm', 'rungWidthMm', 'rungHeightMm', 'rungThicknessMm', 'rungPitchMm', 'rungEndMm'],

  /**
   * 親桁用管支持金具（QRPS1／QRPV1＝上緣；K10L＝下緣，公司實務作法）。
   * - widthMm：金具寬（沿親桁）
   * - outreachMm：向外伸出長（QRPS1＝頂板總長 67；QRPV1＝自親桁內側 42；K10L＝頂板總長（深）60）
   * - clipHoleDiaMm：パイラッククリップ受け孔 φ14
   * 選填：clipHoleFromEndMm、clipHoleFromTopMm、plateHeightMm、slotFromRailMm、
   *   heightMm（K10L 側板高）、gripUpperMm／gripLowerMm（K10L 夾持部 14／24.5）、
   *   fitPlateThkMinMm／fitPlateThkMaxMm（K10L 適用板厚）
   */
  'rack-conduit-bracket': ['widthMm', 'outreachMm', 'clipHoleDiaMm'],

  /**
   * パイラッククリップ（＝蝴蝶夾，兩片半環）。
   * - heightMm：A（安裝面到下端鎖耳總高）
   * - bandWidthMm：B（帶寬，沿管軸）
   * - screwDiaMm／screwLengthMm：附屬なべねじ（M5×20 等）
   * 缺：帶板厚、上端耳片尺寸（⚠ 未確認）
   */
  'pipe-rack-clip': ['heightMm', 'bandWidthMm', 'screwDiaMm', 'screwLengthMm'],
};
