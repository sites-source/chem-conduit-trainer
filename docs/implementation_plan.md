# 半導體化學系統（CDS／VMB）3D 遊戲化電線配管教學系統 — 完整開發計畫書（Claude 執行規格 V2）

> [!IMPORTANT]
> 本文件為可直接交付給 **Claude（含 Claude Code 多 Agent 協作）** 執行的完整技術規格、UI 設計系統、測試策略與拆卡藍圖。
> 專案執行鐵律：**禁止 AI 臆測建模**——所有設備機台與電線配管料件在進入建模前，必須先上網查證目標廠牌的真實型錄尺寸與外觀特徵；若有尺寸或結構不明之處，**必須暫停並向人類確認，嚴禁自行猜測**。

---

## 1. 專案願景與核心目標

1. **遊戲化學習電線配管實務**：讓新進人員透過純網頁 3D 互動操作，學習電線配管路徑規劃、彎管參數計算（彎曲角度、最小彎曲半徑、Offset 偏移量、Saddle 鞍型彎、扣除值 Deduct／延伸量 Gain）以及現場施工注意事項。
2. **強化 3D 空間感與安裝順序**：透過「支撐／附件組裝 ＋ 參數化彎管」的混合流程，建立空間干涉意識（避開機台維修門、化學管路、安全淨空）並熟記正確施工順序。
3. **真實重構半導體化學系統場景**：第一階段聚焦於 **CDS（化學品供應系統）＋ VMB（閥箱）周邊電線配管**，依循日本 JIS 與台灣電工法規基準。
4. **低硬體門檻、零安裝、易維護**：純前端靜態網頁、免資料庫、免登入權限、**不使用貼圖（Zero-Texture）**，僅透過渲染器與程式化幾何呈現現代簡約 BIM 風格，確保一般辦公筆電皆可流暢執行（目標 60 FPS）。

---

## 2. 系統架構與部署規劃

### 2.1 部署平台決策（取代 GAS）
- **推薦平台**：**Cloudflare Pages 或 GitHub Pages**（純靜態網頁，免安裝、免登入、免資料庫、零成本、原生 WebGL 效能無 iframe 沙盒限制）。
- **離線備援**：於 `vite.config.ts` 保留 `vite-plugin-singlefile` 建置指令（`npm run build:single`），必要時可一鍵打包為單一離線 HTML 檔投放公司內網。

### 2.2 前端技術棧（依本專案規模定案）
- **建置工具**：Vite + TypeScript（`strict: true`）
- **UI 與 3D 層**：React 19 + Three.js（`@react-three/fiber` + `@react-three/drei`）
- **狀態管理**：Zustand（場景物件、施工時間軸、Undo/Redo、檢核結果）
- **樣式框架**：Tailwind CSS（搭配獨立 `tokens.css` 管理現代簡約 HUD 色票與字體）
- **碰撞加速**：`three-mesh-bvh`
- **測試工具**：Vitest（單元／幾何／碰撞整合測試）＋ Playwright（WebGL 瀏覽器 E2E 與效能預算驗證）

> [!NOTE]
> 核心運算層 `src/core/`（彎管數學、實物幾何工廠、吸附引擎、BVH 碰撞、法規與安裝順序驗證）全部維持**純 TypeScript（不依賴 React）**，便於單元測試與未來跨框架移植。

### 2.3 資料驅動與目錄結構（零 DB、高可擴充性）
系統初始化直接載入靜態註冊表，不需後端，但將「資料」與「邏輯」徹底分離：

```text
src/
├── types/                     # [契約鎖定] 全域 TypeScript 介面（PartSpec, LevelConfig, ValidationIssue）
├── core/                      # [純 TS 引擎] 與 React 完全解耦
│   ├── geometry/              # 參數化實物幾何工廠（依型錄 mm 尺寸生成 Three.js Geometry）
│   ├── bending/               # 彎管數學引擎（90°、Offset、Saddle、Deduct/Gain、曲線採樣）
│   ├── snapping/              # 3D 軸向鎖定、Port-to-Port 吸附與對齊
│   ├── collision/             # 機台／化學管／維修門淨空區碰撞與間距計算（BVH）
│   └── validator/             # 法規檢核與安裝順序 DAG 驗證引擎
├── data/                      # [靜態註冊表] 新增料件／關卡／法規只需改此層
│   ├── catalog/               # 真實廠牌材料規格表（必含 sourceRef 型錄來源）
│   ├── equipment/             # CDS / VMB 設備機台結構尺寸定義
│   ├── rules/                 # 法規設定檔（TW_CNS.ts / JP_JIS.ts 可一鍵切換）
│   ├── palette.ts             # BIM 與法規平塗色票（無漸層）
│   └── levels/                # 3 大 MVP 關卡配置檔
├── scene/                     # [3D 渲染層] 零貼圖燈光、BIM 輪廓線、正交六視圖與快捷鍵控制器
├── store/                     # [狀態層] Zustand Store + Undo/Redo 動作時間軸
├── styles/                    # [UI Token] tokens.css（現代簡約 HUD 色彩、間距、字體階層）
└── ui/                        # [遊戲化 HUD] 頂部任務列、左側材料欄、右側彎管計算器、底部工具膠囊、驗收報告
tests/
├── unit/                      # Vitest 純數學／法規／資料 Schema 測試
├── integration/               # Vitest Headless Three.js 幾何邊界盒與 BVH 碰撞測試
└── e2e/                       # Playwright WebGL 冒煙、快捷鍵、關卡流與效能預算測試
```

---

## 3. 實物建模鐵律與目標基準廠牌（嚴禁 AI 臆測）

> [!CAUTION]
> **Anti-Hallucination Modeling Protocol（禁止 AI 臆測建模守則）**
> 1. **先查型錄再建模**：建立任何材料或機台幾何前，必須先上網查證下表目標廠牌官方型錄與尺寸圖，將真實尺寸（mm）與來源網址寫入 `docs/REAL_ASSET_SPECS.md` 與 `src/data/catalog/` 的 `sourceRef` 欄位。
> 2. **不明之處必問人類**：若找不到明確寸法、或實機配置存在多種流派（如特定防爆盒出線方向、CDS 盤面開孔位置），**立即停止猜測並條列疑問向人類確認**。
> 3. **單位統一**：資料層一律以 **公釐（mm）** 定義；渲染層統一以 `1 Three.js unit = 1000 mm (1 m)` 換算。

### 3.1 第一階段（MVP）電線配管材料基準廠牌（管路僅限 EMT E19–E63 與 RSG G16–G54）
| 類別 | 繁中／日文／英文對照 | 目標參考廠牌（實作前查型錄） | 基準尺寸與型號範圍（定尺 3,660 mm） |
| :--- | :--- | :--- | :--- |
| **RSG 厚鋼電線管** | 厚鋼電線管（厚鋼電線管 / G管 / RSG，有螺牙） | **Panasonic パナソニック**、外山電気 | **JIS C 8305 / CNS 2606（G16 ～ G54，上限 G54）**：<br>• `G16` 1/2" (OD 21.0 / t 2.3 / ID 16.4mm)<br>• `G22` 3/4" (OD 26.5 / t 2.3 / ID 21.9mm)<br>• `G28` 1" (OD 33.3 / t 2.5 / ID 28.3mm)<br>• `G36` 1-1/4" (OD 41.9 / t 2.5 / ID 36.9mm)<br>• `G42` 1-1/2" (OD 47.8 / t 2.5 / ID 42.8mm)<br>• `G54` 2" (OD 59.6 / t 2.8 / ID 54.0mm) |
| **EMT 薄鋼電線管** | 無螺牙薄鋼電線管（ねじなし電線管 / E管 / EMT） | **Panasonic パナソニック**、外山電気 | **JIS C 8305 / CNS 2606（E19 ～ E63，上限 E63）**：<br>• `E19` 1/2" (OD 19.1 / t 1.2 / ID 16.7mm)<br>• `E25` 3/4" (OD 25.4 / t 1.2 / ID 23.0mm)<br>• `E31` 1" (OD 31.8 / t 1.4 / ID 29.0mm)<br>• `E39` 1-1/4" (OD 38.1 / t 1.4 / ID 35.3mm)<br>• `E51` 1-1/2" (OD 50.8 / t 1.4 / ID 48.0mm)<br>• `E63` 2" (OD 63.5 / t 1.6 / ID 60.3mm) |
| **RSG 螺牙配件** | 螺紋管接頭／鎖緊螺母／護口／預製彎頭（カップリング／ロックナット／ブッシング／ノーマルベンド） | **Panasonic**、日動電工 | 對應 `G16～G54` 全 6 階實寸外徑、六角寬度、管螺牙長與大管徑原廠預製彎頭（僅限 RSG 專用） |
| **EMT 無牙配件** | 無牙管接頭／盒接頭／預製彎頭（ねじなしカップリング／ボックスコネクタ／ノーマルベンド） | **Panasonic**、日動電工 | 對應 `E19～E63` 全 6 階實寸外徑、止付螺絲／壓緊式外型與大管徑預製彎頭（僅限 EMT 專用，嚴禁與 RSG 混接） |
| **防爆密封接頭** | 防爆密封接頭（シーリングフィッティング / EYS，限配 RSG） | **島田電機製作所 SHIMADA**、**星和電機 SEIWA** | 島田電機 `SFT`（縱型）／`SFG`（自在型）／`SFD`（排水型）對應 `G16～G54` 實寸構造 |
| **接線盒／拉線盒** | 防爆出線盒／防水接線盒（防爆アウトレットボックス／プルボックス） | **島田電機**、**星和電機**、日東工業 | 耐壓防爆圓蓋螺栓盒（限配 RSG）、SUS／鋼製一般防水拉線盒（含大管徑穿線箱尺寸） |
| **支撐結構** | C型鋼／全牙螺桿／管束／馬鞍夾（ダクターチャンネル／吊りボルト／パイプクランプ） | **ネグロス電工 NEGUROSU** | ワールドダクター（`D1` 40×30mm、`D2` 40×45mm）、ダクタークリップ（覆蓋 `E19–E63` 與 `G16–G54` 對應外徑）、M10/W3/8 螺桿 |
| **線槽與蝴蝶夾（限非防爆區）** | QR 電纜架／親桁管支持金具／蝴蝶夾（QR ケーブルラック／`QRPS1`・`QRPV1`・パイラッククリップ） | **ネグロス電工 NEGUROSU** | **QR 系列線槽（親桁高 100mm、親桁厚 2.0mm、子桁厚 1.6mm、定尺 3m，`QR20–QR60` 寬 200–600mm）**；搭配線槽親桁用蝴蝶夾／管支持金具（水平 `QRPS1`、垂直 `QRPV1`，支援夾於線槽**上方或下方**，僅限非防爆區 EMT 搭接） |

### 3.2 大型多機台半導體化學室場景與三層公用管架（真實 Sub-fab 實務邏輯）
場域擴大至真實廠務化學供應室規模（預設 `6,600W × 4,200D × 3,400H mm`，11×7 塊 `600×600 mm` 高架地板），**同場配置多種機台與高密度多層管架**，並明確劃分 **「非防爆區」與「防爆區」** 兩種實務工法（絕非單機孤島場景）：

- **同場多機台配置（依真實人體工學與結構邏輯）**：
  1. **LCP-01（局部配電／控制盤，非防爆區）**：`800W × 350D × 1600H mm`，靠背牆落地安裝，頂部出線。
  2. **CDS-01（雙 200L 桶槽化學品供應機櫃）**：`1500W × 900D × 2000H mm`，雙開維修門＋前方 `900mm` 桶車進出淨空區、頂部 `Ø180mm` 排氣立管上接主排氣總管、頂部控制箱與三色塔燈。
  3. **VMB-01 & VMB-02（雙台並排閥箱，附 750mm 落地不鏽鋼底座架）**：每台箱體 `650W × 420D × 1100H mm` 架於 `750mm` 開放式不鏽鋼框架上（總高 `1850mm`，保留底部漏液盤／排液管檢修淨空，且閥件與透明視窗中心正好位於操作員 `1200–1500mm` 視線操作區）；前開門附 `650mm` 90° 掃掠淨空扇區，兩台間留設共用管架立柱縫隙（供垂直下管用）。
  4. **TANK-01（藥液緩衝槽＋防溢堤 Bund，防爆區）**：`900×800×300H mm` 防溢堤內置緩衝槽本體，頂部具化學立管與防爆液位計接口，正上方禁無防護低空跨電管。
- **上方三層公用管架系統（嚴守「電上化下 Dry above Wet」與區域防爆劃分）**：
  - **上層（`Y = 2950 mm`，電氣專用層）**：
    - **非防爆區**：配置 **ネグロス `QR30` 線槽（寬 300mm × 親桁高 100mm）**，供非防爆區機台以 **EMT 管**延伸至線槽上方或下方，透過**蝴蝶夾／親桁管支持金具**扣固於線槽親桁上（電纜再由 EMT 管口＋護口匯入線槽）。
    - **防爆區**：**嚴禁設置開放式線槽**，於防爆區界即改以 **RSG 厚鋼管 ＋ 防爆出線盒 ＋ 島田 EYS 密封接頭** 全密閉配管沿門型 C 型鋼吊架佈設。
  - **中層（`Y = 2550 mm`）**：潔淨公用幹管——**純水 UPW（藍 Ø60mm）** 與 **氮氣 N2（淡黃 Ø48mm）**。
  - **下層（`Y = 2200 mm`）**：**雙層酸鹼化學主幹管（灰紫 Ø90mm × 2 支並列）**，搭配 `Y = 2400 / Z = 740 mm` 之 **主排氣總風管（Ø250mm）** 與各機台垂直排氣／化學支管，每隔 `~1200–1500 mm` 架設真實雙螺桿門型 C 型鋼吊架（Trapeze Rack），形成真實立體管架干涉考題。
- **實務佈管邏輯原則（杜絕 AI 亂拉）**：
  - **非防爆區（EMT → QR 線槽）**：機台側面／頂部接出 EMT → 沿機台間隙專用立柱上管 → 避開風管與化學管 → 延伸至上方 **QR 線槽** 親桁附近時，**自動觸發吸附並渲染蝴蝶夾（可切換夾於 QR 線槽上方或下方）**與管口護口扣固。
  - **防爆區（全密閉 RSG）**：無開放式線槽；全段採 RSG 厚鋼管沿 C 型鋼吊架成排平行佈設，跨防爆區界與距離防爆端子箱 450mm 內必配島田 EYS 密封接頭，絕不橫跨機台正面或維修門。

---

## 4. 3D 零貼圖渲染與法規平塗配色規範

### 4.1 零貼圖效能守則
- **嚴禁任何外部影像貼圖**（`renderer.info.memory.textures === 0` 納入自動化測試）。
- 使用平塗無漸層著色（`MeshLambertMaterial` 或平面受光 `MeshStandardMaterial` 搭配均勻半球光＋主定向光，關閉昂貴後處理），所有機台與管件外框疊加細緻 **BIM 輪廓線（`EdgesGeometry` + `LineSegments`）**。
- 曲線精度：管體圓周 `12～16` 段、彎弧 `6～8` 段；重複小件（管夾、螺栓、線槽橫桿）統一使用 `InstancedMesh`。

### 4.2 法規與 BIM 平塗色票（`src/data/palette.ts`）
支援一鍵切換（快捷鍵 `C`）：**「實物鍍鋅＋法規識別色帶」** ↔ **「BIM 系統全色辨識」**。

| 系統／元素 | 法規基準（JIS Z 9102 / CNS 1306） | 平塗色票 Hex |
| :--- | :--- | :--- |
| 電線管（電力／控制） | 電気：淡黃紅（2.5YR 7/6） | 鍍鋅銀灰 `#B8C0C8` ＋ 色帶 `#E88D4F`（全色模式 `#E88D4F`） |
| 防爆配管／防爆件 | 防爆區強化識別 | 深工業灰 `#5E6770` ＋ 警示橘 `#D96B27` |
| 酸／鹼化學管（障礙） | 酸・アルカリ：灰紫（2.5P 5/4） | `#8C7AA9` |
| 氣體／N2 管（障礙） | ガス：淡黃（2.5Y 8/6） | `#E6CF6A` |
| 純水／冷卻水（障礙） | 水：藍（2.5PB 5/8） | `#4A89C7` |
| CDS／VMB 機台本體 | BIM 簡約白／冷灰 | PP 白 `#EAECEF` / SUS 灰 `#AEB6BF` ＋ 輪廓 `#334155` |
| 安全淨空／開門空間 | 空間警示 | 半透明琥珀 `#F59E0B`（15%＋虛線框） |
| 違規／碰撞高亮 | 錯誤警示 | 警示紅 `#DC2626` |
| 教學鬼影目標 | 步驟指引 | 半透明青藍 `#06B6D4`（30%） |

### 4.3 真實物理空間、體積包絡與三維定位架構（Spatial Fidelity & Positioning）
為徹底避免假 3D 方向錯覺與景深誤判，所有物件強制建構在**單一真實公釐物理空間**中：

1. **統一右手工程座標系（1:1 mm-Native World Space）**：
   - `+X`＝機台正面由左向右（寬度）、`+Y`＝由高架地板向上（高度，`Y = 0` 為基準樓板）、`+Z`＝由機台背面指向操作維修側（深度前方）。
   - 資料層所有位置、長度與外徑皆以真實 `mm` 儲存，渲染層固定換算 `SCALE = 0.001`（`1 Three.js unit = 1000 mm`）。
2. **三層物理體積定義（Physical Volume Envelopes）**：
   - `solidVolume`：實際剛體外殼（機櫃、管壁、C型鋼、接線盒），嚴禁任何幾何穿透。
   - `clearanceVolume`：動態維護淨空量體（如 VMB 門寬 `650mm` 掃掠之 90° 扇形圓柱、CDS 桶槽抽出通道），視覺化為半透明琥珀虛線量體。
   - `keepoutMargin`：法規安全距離包絡（例如酸鹼化學管由實際外徑向外膨脹 `150mm` 的圓柱體），供即時表面淨距計算與防呆警示。
3. **四大精準三維空間控制機制（優於純肉眼拖拉）**：
   - **端口局部座標矩陣對齊（Port Local Frame）**：每個機台接口、EYS、接頭、彎管端點都定義 `{ position_mm, normal_dir, up_dir, nominalSize, system }`，相接時以變換矩陣自動鎖接（對位誤差 `< 0.01 mm`），杜絕歪斜與懸空。
   - **工作平面鎖定（Workplane Lock：XY / XZ / YZ）＋ 落地投影線**：佈管與調整彎管時明確鎖定平面（例如面對垂直化學立管，在 XY 面向上彎會直接撞管，必須切至 XZ 面向前繞行），並同步在地板與牆面投影顯示即時 `X / Y / Z` 毫米標註線。
   - **即時互動 ViewCube ＋ 可選正交輔助小窗（PiP Ortho View）**：畫布角落常駐同步旋轉的 XYZ 三軸指示器／ViewCube，並支援在調彎管參數時開啟俯視（XZ）或側視（ZY）正交小窗消除景深盲區。
   - **1700 mm 真實人體比例尺參考（快捷鍵 `P` 開關）**：於機台維修走道前方可一鍵顯示簡約半透明 `1700 mm` 操作員輪廓，讓新進人員直覺感知配管高度（腰部、頭部、需架梯高度）與開門操作空間。
4. **3D 空間即時實體碰撞與 QR 線槽自動扣件機制**：
   - **即時硬碰撞防穿模（Real-Time Hard Collision Prevention）**：在拖曳零件、拉管或調整彎管參數的**每一幀**，透過 `three-mesh-bvh` 即時檢測目前物件之 `solidVolume` 與全場所有既有剛體（機台本體、化學管、排氣風管、門型吊架、已安裝電線管與支撐柱）：
     - 發生實體接觸或穿透時，**即時高亮衝突接觸點、顯示穿透深度（mm），並物理阻擋確認放置（或自動鉗制停在實體表面外緣）**，杜絕任何穿模落地。
   - **即時軟淨空警示（Soft Clearance Detection）**：當管路侵入 VMB 650mm 開門扇區、CDS 900mm 桶車通道或距酸鹼管 `< 150mm` 時，即時高亮半透明干涉量體與實測距離。
   - **近接 QR 線槽自動渲染蝴蝶夾（Auto Butterfly Clamp on QR Rack）**：在非防爆區將 EMT 管延伸至 **ネグロス QR 線槽（親桁高 100mm）** 邊緣吸附熱區（`< 80mm`）時，系統自動對齊親桁並**即時渲染出實物蝴蝶夾／線槽親桁支持金具（`QRPS1`／`QRPV1`）扣緊線槽與 EMT 管**，同時於末端自動加上防割護口；玩家可按快捷鍵或面板開關即時切換**「夾持於線槽上方」↔「夾持於線槽下方」**。

---

## 5. 現代簡約遊戲化 UI／UX 設計規範（UI Design System）

> [!TIP]
> **互動視覺參考原型**：請先檢視並操作已產出的風格原型 [ui_style_reference.html](file:///Users/juice/.gemini/antigravity/brain/3f29eefd-0bde-403a-8836-15d1e1ef2975/ui_style_reference.html)，UI Agent 實作時須以該視覺密度、配色克制感與互動回饋為基準。

### 5.1 設計哲學：「Shapr3D × Linear × 輕遊戲化微回饋」
1. **視口優先（Viewport-First ≥ 85%）**：3D BIM 場景永遠滿版占據整個螢幕；所有面板皆為**輕量懸浮島（Floating HUD Islands）**且可單鍵折疊，絕不使用笨重的傳統側邊滿版切版。
2. **純平塗、零漸層、俐落邊線**：UI 與 3D 視覺語言一致——不使用漸層按鈕、霓虹發光或重度陰影；改用高對比平面色塊、`1px solid` 精準邊框與極細微陰影（`shadow-sm`）拉開層次。
3. **工業精度字體與對齊**：
   - 中文／介面字體：`Inter`, `Noto Sans TC`, system-ui（乾淨無襯線，層級分明）。
   - 工程數據字體：`JetBrains Mono` / `ui-monospace`，**所有角度、mm 尺寸、座標、分數強制啟用 `font-variant-numeric: tabular-nums`**，滑動拉桿時數字絕不跳動抖動。
4. **克制而有感的「遊戲化（Gamification）」**：
   - 不用花俏手遊貼圖或彈窗干擾，改用**精準即時的遊戲化回饋**：
     - 頂部**步驟進度膠囊（Step Pills）**：每達成一項正確施工步驟即點亮綠色進度節點並彈出 2.5 秒不擋操作之微提示 Toast。
     - 右側**360° 累計彎角警戒計量條**：像賽車轉速表般隨彎管即時伸長（綠 `≤270°` → 琥珀 `271°–360°` 警告 → 紅 `>360°` 違規）。
     - 3D 場景**即時違規氣泡（In-Viewport Callout）**：拖動參數造成撞管或間距不足時，立即在違規處跳出紅框標記。
     - **完工驗收評分環（Score Ring 0–100）**：提交後滑出右側抽屜，逐條列出 PASS / FAIL 與法規依據，點擊任一違規項即觸發 3D 鏡頭平滑飛行特寫。

### 5.2 Design Tokens（`src/styles/tokens.css`）
| Token 類別 | 名稱 | Light BIM 預設值 | 用途說明 |
| :--- | :--- | :--- | :--- |
| **畫布背景** | `--canvas-bg` | `#F4F6F8` | 明亮乾淨的現代 BIM 淺灰白底，與法規管色形成高對比 |
| **HUD 面板底** | `--hud-surface` | `rgba(255, 255, 255, 0.94)` | 懸浮面板底色（極輕微半透明，不模糊過度影響效能） |
| **次級區塊底** | `--hud-subtle` | `#F8FAFC` | 數值讀數卡、未選取卡片背景 |
| **主要邊線** | `--hud-border` | `#E2E8F0` | 1px 精準邊框，維持 CAD/BIM 俐落感 |
| **主字／次字** | `--text-primary` / `--text-muted` | `#0F172A` / `#64748B` | 確保 ≥ 7:1（主字）與 ≥ 4.5:1（次字）可讀性 |
| **強調主色** | `--accent-primary` | `#0F766E`（深青綠）或 `#2563EB`（工程藍） | 選中態、主按鈕 CTA（刻意避開與法規管色橘/紫/黃/紅衝突） |
| **狀態語意色** | `--state-pass` / `--state-warn` / `--state-fail` | `#10B981` / `#F59E0B` / `#DC2626` | 檢核通過、實務提醒、法規違規 |
| **圓角與間距** | `--radius-panel` / `--radius-card` | `12px` / `8px` | 現代簡約微圓角；底部工具膠囊採 `9999px`（Full Pill） |

### 5.3 五區懸浮 HUD 版面規範
1. **頂部精簡任務列（Top Mission Bar，高 48px）**：左＝關卡徽章與步驟進度條；中＝「教學引導／自由實戰」切換、`TW_CNS / JP_JIS` 規程切換、配色模式切換；右＝「提交驗收」主按鈕。
2. **左側實物材料欄（Left Material Dock，寬 224px，可收合）**：4 大分類頁籤（鋼管／防爆／支撐／線槽），每張材料卡必含**繁中主名＋日／英副名＋廠牌＋真實 mm 規格＋法規色點**。
3. **右側情境彎管計算面板（Right Contextual Inspector，寬 256px，快捷鍵 `B` 開關）**：只在選取管路或彎管模式顯示；含彎管型態、角度快選鈕（`15°/22.5°/30°/45°/90°`）、偏移量／扣除值滑桿、即時 4 格工程讀數（Travel、Shrink、內彎半徑 vs 6D、化學管淨距）、360° 累計彎角計量條，以及教學模式專屬「現場眉角」小卡。
4. **底部快捷鍵工具膠囊（Bottom Floating Capsule）**：居中懸浮，整合「組裝／彎管 (`Tab`)」、「軸向鎖定 (`X/Y/Z`)」、「淨空／鬼影 (`H`)」、「六視圖 (`1-6`)」與 Undo/Redo。
5. **右側滑出式驗收報告抽屜（Exam Report Drawer，寬 320px）**：提交驗收時展開，含 0–100 分數環、規則版本標籤、可點擊飛鏡的 PASS/FAIL 條目列表。

---

## 6. 核心玩法、彎管數學與快捷鍵

### 6.1 混合模式作業流程
```mermaid
flowchart LR
    A["1. 現場勘查與讀圖"] --> B["2. 支撐與結構組裝 (C型鋼/吊架/線槽)"]
    B --> C["3. 關鍵附件定位 (接線盒/EYS防爆密封/管束)"]
    C --> D["4. 參數化彎管佈設 (90° / Offset / Saddle)"]
    D --> E["5. 自動法規與干涉檢核"]
    E --> F{"全數通過?"}
    F -- "否：3D高亮違規與法規說明" --> C
    F -- "是：產出評分與實務重點回顧" --> G["過關 / 進階實戰"]
```

### 6.2 參數化彎管數學模組（`src/core/bending/`，依 **CACTUS カクタス SB 系** 實機參數建置）
系統彎管幾何與扣除值／中心彎曲半徑（Centerline Bend Radius, $R$）直接鎖定公司實務使用之 **CACTUS（株式会社カクタス）油壓彎管器 SB 型** 鞋模（ベンダーシュー）規格表，存放於 `src/data/catalog/benders.ts`：

| 管種 | CACTUS SB 鞋模型號 | 適用管徑 | 中心彎曲半徑 $R$ (mm) | 1 次推壓最大角度 | 現場實務與教學重點 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **RSG 厚鋼** | `BS-G16` | `G16` (1/2") | **100** | $90^\circ$ | 一次推壓完成 90° |
| **RSG 厚鋼** | `BS-G22` | `G22` (3/4") | **120** | $90^\circ$ | 一次推壓完成 90° |
| **RSG 厚鋼** | `BS-G28` | `G28` (1") | **150** | $90^\circ$ | 一次推壓完成 90° |
| **RSG 厚鋼** | `BS-G36` | `G36` (1-1/4") | **180** | $90^\circ$ | 一次推壓完成 90° |
| **RSG 厚鋼** | `BS-G42` | `G42` (1-1/2") | **220** | $90^\circ$ | 一次推壓完成 90° |
| **RSG 厚鋼** | `BS-G54` | `G54` (2") | **240** | $90^\circ$ | 一次推壓完成 90°（公司管徑上限） |
| **薄鋼對照鞋模** | `BS-C19` | `E19` (OD 19.1) | **107** | $90^\circ$ | ⚠️ CACTUS 原廠註記 E 管薄壁非建議，須提示防壓扁座屈 |
| **薄鋼對照鞋模** | `BS-C25` | `E25` (OD 25.4) | **150** | $90^\circ$ | 同上（或依貴司規範切換手動彎管器參數檔） |
| **薄鋼對照鞋模** | `BS-C31` | `E31` (OD 31.8) | **190** | $90^\circ$ | 同上 |
| **薄鋼對照鞋模** | `BS-C39` | `E39` (OD 38.1) | **250** | $90^\circ$ | 同上 |
| **薄鋼對照鞋模** | `BS-C51` | `E51` (OD 50.8) | **380** | **$30^\circ$** | ⚠️ 單次僅能壓 30°，須採**分段推進彎管**或改用原廠預製彎頭 |
| **薄鋼對照鞋模** | `BS-C63` | `E63` (OD 63.5) | **430** | **$30^\circ$** | ⚠️ 單次僅能壓 30°，須採**分段推進彎管**或改用原廠預製彎頭 |

- **90° 標準彎**：依 CACTUS SB 對應鞋模半徑 $R$ 與管徑計算畫線起彎點、扣除值（Deduct／伸長補正）與 90° 展開弧長 $L_{\text{arc}} = \frac{\pi}{2} R$，並自動檢核內側半徑 $R_{\text{inner}} = R - \frac{OD}{2}$ 與法規 $6 \times ID$（同時對照 SB 實機標記環 Mark Ring 角度邏輯）。
- **Offset S 彎**：兩彎點距 $L_{\text{travel}} = O \times \csc(\theta)$；縮短量 $S = O \times \tan(\theta / 2)$。
- **3 點／4 點 Saddle 鞍型彎**：依障礙物外徑＋安全淨空計算中心彎角與反彎點，自動生成平滑低面數跨越路徑。
- **Phase 0 查證項目**：`T0-1` 須一併查證 CACTUS SB 型官方「曲げ早見表（彎管速查表／伸び・扣除值）」與ピボットシュー（Pivot Shoe）固定孔位間距，確保彎管畫線公式與實機完全一致；若 EMT 在貴司實務另有指定手動彎管器型號，亦可於 `src/data/catalog/benders.ts` 掛載獨立彎管器 Profile 切換。

### 6.3 快捷鍵總表
- 滑鼠：左鍵點選／吸附放置；右鍵拖曳旋轉；中鍵／`Shift+右鍵` 平移；滾輪縮放。
- 鍵盤：`1–6` 正交六視圖、`F` 聚焦物件、`X/Y/Z` 鎖軸、`R / Shift+R` 旋轉（90°，搭 `Alt` 15°）、`Tab` 切組裝／彎管、`B` 彎管面板、`H` 淨空／鬼影、`P` 1700mm 人體比例尺、`C` 切換配色視圖、`Ctrl+Z/Y` 復原重做、`Del/Esc` 刪除／取消。

---

## 7. 法規檢核規則與 MVP 三大關卡

### 7.1 法規檢核（支援 `TW_CNS` 與 `JP_JIS` 動態切換）
1. **彎管法規**：兩拉線盒間累計彎角 $\le 360^\circ$（$>270^\circ$ 黃牌實務警告）；內彎半徑 $\ge 6 \times ID$；不得有銳角彎（內角 $< 90^\circ$）。
2. **空間干涉、電上化下與淨空**：
   - 零實體穿透（CDS／VMB／TANK／主排氣總風管 Ø250／各機台排氣與化學立管／門型吊架）。
   - **電上化下分層原則（Dry above Wet）**：電線管水平段嚴禁佈設於酸鹼雙層化學管正下方（防止藥液滴漏造成電管腐蝕短路）。
   - 禁入**CDS 桶車維修通道（900mm 深）與 VMB 前門 650mm 掃掠淨空區**；垂直下管應走機台間隙專用立柱，不可遮擋視窗與維修門。
   - 電管與酸鹼／溶劑化學管最小安全距離 $\ge 150\text{mm}$（規則檔可調）。
3. **EMT／RSG 選材與區域線槽防呆**：
   - **防爆區嚴禁使用線槽與無牙 EMT 薄鋼管**：防爆區（Class I / 1種場所）不可配置開放式線槽，必須全段選用 **RSG 厚鋼電線管** 搭配螺牙防爆配件（EYS／防爆盒）；唯有**非防爆區**才設有 **ネグロス QR 線槽** 並由機台配 EMT 管以蝴蝶夾扣接至線槽上方或下方。
   - **禁止跨系統混接配件**：EMT 必配無牙止付／壓緊接頭與護口；RSG 必配螺紋接頭、鎖緊螺母與護口；管束亦須匹配實際外徑（例如 `E25` OD 25.4mm vs `G22` OD 26.5mm）。
4. **安裝順序 DAG**：支撐結構（門型吊架／C型鋼／立柱）必先於管束與電管；防爆區進線須依序配防爆盒 → EYS 密封接頭 → RSG 厚鋼管；入盒須具對應盒接頭或鎖緊螺母／護口；EMT 接至 QR 線槽末端必有蝴蝶夾扣固與護口保護。
5. **現場防呆**：固定點間距（箱體近端台規 $\le 900\text{mm}$／日規 $\le 300\text{mm}$；管段台規 $\le 1500\text{mm}$／日規 $\le 2000\text{mm}$）；防爆端子箱 **$450\text{mm}$ 內** 必裝 EYS；化學區進線應優先採側面／底部入盒（或於 RSG 低點配 SFD 排水型防爆密封接頭），避免頂部無防護直入導致藥液／冷凝水滲入箱內；禁止無防護於開放藥液槽／緩衝槽正上方低空跨線。

### 7.2 MVP 3 關卡（皆於大型多機台化學室中進行，支援教學引導 ＋ 自由實戰雙模式）
1. **LV.01 非防爆區 EMT 上管至 QR 線槽（蝴蝶夾自動扣固＋90° 彎＋支撐順序）**：由非防爆區 `VMB-01` 側邊配 `EMT E25 (3/4")` 沿機台間隙立柱上管，先裝 C型鋼／管束再彎管延伸至 `Y=2950` **ネグロス QR30 線槽**處，觸發**自動渲染蝴蝶夾（可選線槽上方或下方夾持）**並避開前門淨空。
2. **LV.02 非防爆區多層管架立體干涉跨越（EMT Offset 與 Saddle＋QR 線槽搭接）**：在三層管架交錯區（UPW／N2／酸鹼雙層管＋Ø250 主排氣風管＋機台排氣立管）完成雙支 EMT 管並列佈設並以蝴蝶夾扣上 QR 線槽，練習「電上化下」選層、即時 3D 碰撞閃避、XZ/XY 平面 Offset 與 Saddle 跨越及拉線盒增設。
3. **LV.03 全場防爆區綜合實戰（無開放線槽，純 RSG 厚鋼管＋防爆封止）**：於同場配置 `LCP-01 + CDS-01 + VMB-01/02 + TANK-01` 之化學室內，防爆區段**不設開放式線槽**，由區界防爆拉線盒起全段改配 `RSG G22／G36` 厚鋼管沿 C 型鋼門型吊架佈設 → 避開主排氣風管與酸鹼管下方 → 沿機台間隙柱位下管 → 跨防爆區界與 450mm 內配島田 EYS（誤用 EMT 立即紅牌）→ 側面防滲液入盒接入 `VMB-02` 與 `CDS-01` 防爆控制箱。

---

## 8. 程式測試方法、全量分片與階段測試目標（Testing & Sharding Architecture）

針對本專案「純前端 3D 工程教學工具」的規模，將測試切分為 **L1 契約／L2 單元／L3 Headless 3D 整合／L4 瀏覽器 E2E／L5 人工視覺關卡**，並明確規範**分片平行執行方式**與**各階段放行目標**。

### 8.1 單元測試規範（Unit Tests — Vitest，純邏輯 `< 5 秒`）
集中於 `tests/unit/`，不啟動 DOM 或瀏覽器，專測確定性工程計算與規則：

| 測試檔案 | 對應模組 | 必測項目與關鍵斷言（Assertions） | 覆蓋率目標 |
| :--- | :--- | :--- | :---: |
| `data.schema.test.ts` | `src/data/*` | • 全部 EMT (`E19–E63`)、RSG (`G16–G54`) 與 CACTUS SB 鞋模具合法 `sourceRef` 與正數 mm 尺寸<br>• 全部關卡引用之料件 ID、接口名稱、法規鍵值皆存在 | 100% Schema |
| `bending.test.ts` | `src/core/bending/` | • CACTUS SB 鞋模半徑（`BS-G16` R100 ～ `BS-G54` R240、`BS-C19` R107 ～ `BS-C63` R430）<br>• 90° 展開弧長與扣除值、30° Offset (`Travel = 2.0×O`)、45° Offset (`1.414×O`)、縮短量與 3/4 點 Saddle 座標誤差 `< 0.1 mm`<br>• `E51/E63` 單次推壓 > 30° 必觸發分段推壓警告 | 行 ≥ 90%<br>分支 ≥ 85% |
| `snapping.test.ts` | `src/core/snapping/` | • Port Local Frame 矩陣對位誤差 `< 0.01 mm`（法向量反向對齊、上向量一致）<br>• `X/Y/Z` 軸向鎖定與 `XY/XZ/YZ` 工作平面鎖定座標計算正確 | 行 ≥ 90% |
| `validator.test.ts` | `src/core/validator/` | • 累計彎角邊界：`270°`(Pass) / `315°`(Warn) / `360°`(Pass) / `361°`(Fail)<br>• 最小內彎半徑：`5.9D`(Fail) / `6.0D`(Pass)；銳角 `<90°`(Fail)<br>• `TW_CNS`（近端 900 / 段距 1500mm）與 `JP_JIS`（300 / 2000mm）切換正確<br>• 防爆區誤用 EMT 必判 Fail、EMT/RSG 配件混接與管束外徑不符必判 Fail<br>• 安裝順序 DAG：先放管後補 C型鋼必判 Fail；箱體 450mm 內缺 EYS 必判 Fail | 行 ≥ 90%<br>分支 ≥ 85% |
| `store.test.ts` | `src/store/` | • 施工動作時間軸、Undo/Redo 狀態完整回溯、切換關卡狀態徹底重置（無殘留） | 行 ≥ 85% |

### 8.2 3D 幾何與空間碰撞整合測試（Headless Integration — Vitest + Three.js，`< 10 秒`）
集中於 `tests/integration/`，直接以 Node 內無頭 Three.js 驗證真實 mm 體積，免等瀏覽器即可秒速抓出 3D 空間錯誤：

| 測試檔案 | 測試內容與定量斷言 |
| :--- | :--- |
| `geometry.bounds.test.ts` | 遍歷全部 EMT/RSG 管件、配件、C型鋼、線槽、CDS 與 VMB 之 Geometry Builders：<br>1. `Box3` 邊界盒長寬高與 `catalog` 實寸（mm × 0.001）誤差 $\le 1\text{ mm}$。<br>2. 頂點數 $> 0$、索引完整、**零 `NaN` 座標**、所有材質無 `map` 貼圖。 |
| `collision.bvh.test.ts` | 以真實 mm 場景測試 `three-mesh-bvh`：<br>1. 水平管在 `XY` 平面向上彎（`+Y`）撞擊垂直 `Ø76mm` 酸鹼立管 → **100% 判為實體貫穿 Fail**。<br>2. 改於 `XZ` 平面向前繞行（`+Z`），表面距 `140mm` → **判安全間距 Fail**；表面距 `160mm` → **Pass**。<br>3. 管路或支架侵入 VMB 門寬 `650mm` 90° 掃掠淨空扇區 → **判開門淨空違規 Fail**。 |

### 8.3 端對端瀏覽器測試規範（E2E Tests — Playwright + Headless Chromium WebGL）
集中於 `tests/e2e/`（以 `--use-gl=angle --use-angle=swiftshader` 啟用穩定無頭 WebGL），拆分為 5 支獨立規格檔以便分片執行：

| E2E 規格檔 | 驗證情境與斷言 |
| :--- | :--- |
| `01-smoke-catalog.spec.ts` | 啟動首頁與 Catalog Inspector，逐一點選 EMT `E19–E63`、RSG `G16–G54`、EYS、C型鋼、線槽與 CDS/VMB，斷言全程 `console.error === 0`、`pageerror === 0` 且 WebGL Context 健康。 |
| `02-viewport-shortcuts.spec.ts` | 驗證滑鼠拖曳 Orbit／滾輪縮放、正交視角鍵 `1–6`、工作面切換、`Tab`、`B`、`H`（淨空）、`P`（1700mm 人體比例尺）、`C`（配色模式）與 `Ctrl+Z/Y` 全部生效且 UI 狀態同步。 |
| `03-level-guided.spec.ts` | 在「教學引導模式」完成 LV.01（EMT 90° 彎＋先裝 C型鋼）與 LV.02（XZ 面繞行避開化學立管），驗證鬼影顯示、步驟進度條推進、眉角提示卡與過關判定。 |
| `04-level-exam-scoring.spec.ts` | 在「自由實戰模式」進入 LV.03（防爆區）：先故意選用 EMT 觸發防爆紅牌違規並驗證驗收報告抽屜列出條文且可點擊飛鏡定位；再改以 RSG `G22` ＋ 島田 EYS 正確完賽取得 Pass。 |
| `05-perf-zero-texture.spec.ts` | 於 LV.01～LV.03 讀取 `window.__DEBUG_RENDERER_INFO__`，強制斷言：<br>• `memory.textures === 0`（嚴格零貼圖）<br>• `render.calls <= 120`（Draw Calls 上限）<br>• `render.triangles <= 80000`（總三角面數預算） |

### 8.4 全量測試與分片方式（Full Test Suite & Sharding Strategy）
為兼顧「開發時秒級回饋」與「CI 全量驗證不逾 2 分鐘」，依執行情境分成三級：

1. **單卡開發快跑（Per-Ticket Local Gate，`< 15 秒`）**：
   - `npm run typecheck` ＋ 該卡片專屬測試檔（如 `npx vitest run tests/unit/bending.test.ts`）。
2. **本機全量一鍵指令（Local Full Suite，`npm run test:all`）**：
   - 串行執行 `typecheck → test:unit → test:int → test:e2e --workers=2`（限制 2 個瀏覽器 Worker，確保一般開發筆電不吃滿記憶體）。
3. **CI／PR 全量平行分片架構（3-Shard Parallel CI，總耗時目標 `< 2 分鐘`）**：

```mermaid
flowchart LR
    PR["PR / Epic 合併觸發"] --> S1["Shard 1: Static + Unit + Headless 3D (Vitest threads, ~15s)"]
    PR --> S2["Shard 2: Playwright E2E --shard=1/2 (01 Smoke / 02 Shortcuts / 05 Perf, ~45s)"]
    PR --> S3["Shard 3: Playwright E2E --shard=2/2 (03 Guided / 04 Exam Scoring, ~55s)"]
    S1 & S2 & S3 --> M["Merge Gate: 合併 Coverage + Playwright Blob Report -> docs/QA_REPORT.md"]
```

- **分片切分原則（依執行耗時均衡分配）**：
  - **Shard 1（非瀏覽器高速全檢）**：`npx tsc --noEmit && npx vitest run --pool=threads --coverage`，一次跑完所有 L1 Schema + L2 Unit + L3 Headless 3D Integration。
  - **Shard 2（Playwright `--shard=1/2`）**：承擔渲染冒煙、Catalog Inspector、快捷鍵與零貼圖／Draw Calls 效能稽核（`01`, `02`, `05`）。
  - **Shard 3（Playwright `--shard=2/2`）**：承擔長流程關卡互動與評分報告驗證（`03`, `04`）。
- **重試與不穩定防護**：Playwright CI 設定 `retries: 1`、`trace: 'on-first-retry'`、`screenshot: 'only-on-failure'`，失敗時自動留存截圖與 Trace 供 QA Agent 除錯；**任一 Shard 紅燈一律阻擋合併與部署**。

### 8.5 各開發階段測試目標與放行關卡（Phase-by-Phase Test Objectives）

| 開發階段（Wave / Epic） | 必跑測試範圍 | 階段定量測試目標（Exit Criteria） | 負責驗證角色 |
| :--- | :--- | :--- | :--- |
| **Wave 0（E0 實物查證）** | L5 Gate 1 人工審核 | `docs/REAL_ASSET_SPECS.md` 覆蓋 EMT `E19–E63`、RSG `G16–G54`、CACTUS SB 鞋模與 CDS/VMB，來源 URL 100% 可追溯，疑問清單獲人類核准 | Orchestrator ＋ 人類 |
| **Wave 1（E1 骨架契約）** | L1 型別 ＋ L2 Schema / Store | `tsc --noEmit` 0 錯；`data.schema.test.ts` 與 `store.test.ts` 100% 綠燈；空 Playwright 冒煙可正常啟動 WebGL | Orchestrator |
| **Wave 2A（E2 3D 幾何）** | L3 `geometry.bounds` ＋ L4 `01/05` ＋ **L5 Gate 2** | 全部零件邊界盒誤差 $\le 1\text{mm}$、0 NaN、`textures === 0`；Catalog Inspector 通過人類 360° 實物外型核對（Gate 2） | 3D Dev → QA ＋ 人類 |
| **Wave 2B（E3 核心引擎）** | L2 `bending / snapping / validator` ＋ L3 `collision.bvh` | `bending / snapping / validator` 覆蓋率 **≥ 90%**；垂直立管 XY 貫穿／XZ 繞行／門寬 650mm 淨空測試 100% 準確 | Core Engine Dev |
| **Wave 2C（E4 簡約 UI）** | L1 型別 ＋ L4 `02-viewport-shortcuts` | UI 編譯 0 錯、所有快捷鍵與面板折疊／切換狀態驗證通過、視口占比 ≥ 85% | UI Dev → QA |
| **Wave 3（E5 整合發版）** | **全量 3-Shard CI（L1–L4 全跑）** ＋ 離線單檔驗證 | **3 個 Shard 全綠燈**、Core 覆蓋率 ≥ 90%、LV.01～LV.03 教學與實戰全通、`textures === 0`、`calls <= 120`、`triangles <= 80k`、`build:single` 產出之單一 HTML 可離線開啟正常運作 | QA / Verifier（獨立驗收） |

---

## 9. 專案拆卡方式（Ticket Breakdown for AI Execution）

### 9.1 拆卡原則（適合本專案規模與 Claude 執行）
- **單卡單責、檔案邊界清楚**：每張卡只負責 1 個內聚模組（約 1～2 小時 AI 工作量），明確列出 **Owned Files**，確保平行施工的 Agent 絕不互相覆寫同一檔案。
- **契約先行（Contract-First）**：先由主控完成 `T1-2`（鎖定 `src/types/` 與 Store 介面），之後 **Core Engine、3D Geometry、UI HUD 三條線即可高度平行開發**！
- **每卡自帶驗收指令**：任何卡片未跑過其指定測試指令（`npm run test:unit` / `test:int` / `test:e2e`）不得標記完成。

### 9.2 拆卡依賴與平行推進圖

```mermaid
flowchart TD
    T0_1["T0-1 查證電線管與配件型錄"] --> G1{"Gate 1: 人類核對實物規格"}
    T0_2["T0-2 查證CDS/VMB實機結構"] --> G1
    G1 --> T1_1["T1-1 初始化Vite/React/TS/Vitest/Playwright"]
    T1_1 --> T1_2["T1-2 鎖定核心型別契約與Zustand Store介面"]
    T1_1 --> T1_3["T1-3 建立Palette與TW_CNS/JP_JIS法規註冊表"]

    T1_2 --> T2_1["T2-1 BIM零貼圖渲染器與六視圖快捷鍵"]
    T1_2 --> T3_1["T3-1 彎管數學引擎 (90°/Offset/Saddle/Deduct)"]
    T1_2 --> T4_1["T4-1 UI Design Tokens與五區懸浮HUD骨架"]

    T2_1 --> T2_2["T2-2 參數化幾何: EMT/RSG鋼管與接頭/EYS/防爆盒"]
    T2_1 --> T2_3["T2-3 參數化幾何: C型鋼/管束/線槽"]
    T2_1 --> T2_4["T2-4 參數化幾何: CDS與VMB機台+淨空區"]
    T2_2 & T2_3 & T2_4 --> T2_5["T2-5 Catalog Inspector實物預覽器"]
    T2_5 --> G2{"Gate 2: 人類目視核對3D實物模型"}

    T3_1 --> T3_2["T3-2 端口吸附與XYZ軸向鎖定引擎"]
    T3_1 --> T3_3["T3-3 BVH碰撞與開門淨空/化學管間距引擎"]
    T3_3 --> T3_4["T3-4 法規檢核與安裝順序DAG評分引擎"]

    T4_1 --> T4_2["T4-2 材料型錄欄與右側即時彎管計算器UI"]
    T4_1 --> T4_3["T4-3 教學步驟條/鬼影提示與驗收報告抽屜UI"]

    G2 & T3_2 & T3_4 & T4_2 & T4_3 --> T5_1["T5-1 串接混合操作流與3大MVP關卡資料檔"]
    T5_1 --> T5_2["T5-2 Playwright E2E與零貼圖/60FPS效能壓測"]
    T5_2 --> T5_3["T5-3 靜態部署設定(Cloudflare/GitHub Pages)+離線單檔"]
```

### 9.3 完整 20 張開發卡清單（Epic 0 ～ Epic 5）

| 卡號 | Epic | 卡片名稱 | 負責 Agent | 前置卡 | 修改範圍（Owned Files） | 驗收標準與驗證指令 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`T0-1`** | E0 實物查證 | 查證 EMT／RSG 配件與 **CACTUS SB 系彎管器**真實型錄（Panasonic／島田／星和／ネグロス／カクタス） | Researcher | 無 | `docs/REAL_ASSET_SPECS.md`（前半） | 每項附官方來源、EMT(E19–E63)與RSG(G16–G54)實寸及 CACTUS SB 彎管早見表，不明處列問題清單 |
| **`T0-2`** | E0 實物查證 | 查證 CDS／VMB 實機結構特徵與開門淨空尺寸 | Researcher | 無 | `docs/REAL_ASSET_SPECS.md`（後半） | 附真實參考照片來源、VMB/CDS 各模組實寸與接口座標定義 |
| **`T1-1`** | E1 骨架契約 | 初始化專案骨架與測試環境（Vite+React+TS+R3F+Vitest+Playwright） | Orchestrator | Gate 1 | `package.json`, `vite.config.ts`, `tsconfig.json` | `npm run build` 與空測試 `npm test` 綠燈 |
| **`T1-2`** | E1 骨架契約 | 鎖定全域型別契約、端口格式與 Zustand Store 介面（含 Undo/Redo） | Orchestrator | `T1-1` | `src/types/*`, `src/store/*` | `tsc --noEmit` 通過；Store Undo/Redo 單元測試綠燈 |
| **`T1-3`** | E1 骨架契約 | 建立法規平塗色票、`TW_CNS`/`JP_JIS` 規則檔與 Catalog 靜態資料 | Researcher | `T1-2` | `src/data/palette.ts`, `src/data/rules/*`, `src/data/catalog/*` | L1 Schema 測試全數通過，每筆料件具 `sourceRef` |
| **`T2-1`** | E2 3D 渲染 | 建置 BIM 零貼圖場景、邊線材質工廠、六視圖鏡頭與快捷鍵控制器 | 3D Dev | `T1-2` | `src/scene/BimScene.tsx`, `CameraRig.tsx`, `ShortcutController.tsx` | 畫布正常渲染高架地板網格、`1-6/F/H/C` 鍵可切換視角與模式 |
| **`T2-2`** | E2 3D 渲染 | 實物參數幾何：EMT(E管)／RSG(G管)鋼管、無牙／有牙接頭、EYS 密封接頭、防爆／拉線盒 | 3D Dev | `T1-3`, `T2-1` | `src/core/geometry/conduit/*`, `fittings/*`, `boxes/*` | L3 邊界盒測試誤差 $\le 1\text{mm}$、零貼圖、無 NaN |
| **`T2-3`** | E2 3D 渲染 | 實物參數幾何：ネグロス C型鋼、門型吊架、管束、`QR` 線槽（親桁高100mm）與蝴蝶夾（`QRPS1/QRPV1`） | 3D Dev | `T1-3`, `T2-1` | `src/core/geometry/supports/*`, `tray/*` | L3 邊界盒測試通過、重複零件已採 `InstancedMesh`、蝴蝶夾支援上方／下方姿勢 |
| **`T2-4`** | E2 3D 渲染 | 實物參數幾何：多機台（LCP／CDS／附底座雙 VMB／緩衝槽防溢堤）＋三層管架與排氣總管 | 3D Dev | `T1-3`, `T2-1` | `src/data/equipment/*`, `src/core/geometry/equipment/*` | 全部機台與管架比例還原 `REAL_ASSET_SPECS.md`，淨空量體可開關 |
| **`T2-5`** | E2 3D 渲染 | 建立「Catalog Inspector 實物零件預覽頁」供人類審核（Gate 2） | 3D Dev | `T2-2`..`T2-4` | `src/scene/CatalogInspector.tsx` | 可點選全部零件與機台 360° 檢視尺寸標註並通過 Gate 2 |
| **`T3-1`** | E3 核心引擎 | 實作參數化彎管數學引擎（EMT／RSG 之 CACTUS SB 90° Deduct、Offset、Saddle） | Core Engine | `T1-2` | `src/core/bending/*`, `tests/unit/bending.test.ts` | L2 單元測試覆蓋率 ≥ 90%，公式誤差 $< 0.1\text{mm}$ |
| **`T3-2`** | E3 核心引擎 | 實作 Port-to-Port 吸附、X/Y/Z 鎖軸與 **QR 線槽近接自動生成蝴蝶夾（上／下方切換）** | Core Engine | `T3-1` | `src/core/snapping/*`, `tests/unit/snapping.test.ts` | 端口對齊誤差 $< 0.01\text{mm}$；EMT 靠近 QR 線槽自動生成蝴蝶夾並可切換上下夾持 |
| **`T3-3`** | E3 核心引擎 | 實作 **3D 即時硬碰撞阻擋（`three-mesh-bvh` 防穿模）**、開門淨空與化學管安全距離計算 | Core Engine | `T1-2` | `src/core/collision/*`, `tests/integration/collision.test.ts` | 操作中即時阻擋穿模並回報穿透深度；L3 碰撞測試 100% 準確 |
| **`T3-4`** | E3 核心引擎 | 實作法規檢核（360°/6D/間距/EYS/EMT防爆禁令與配件防混接）與安裝順序 DAG 引擎 | Core Engine | `T3-1`, `T3-3` | `src/core/validator/*`, `tests/unit/validator.test.ts` | L2 規則與 DAG 測試覆蓋率 ≥ 90%，支援 `TW_CNS`／`JP_JIS` 切換 |
| **`T4-1`** | E4 簡約 UI | 建立 UI Design Tokens（`tokens.css`）與 5 區浮動 HUD 佈局骨架 | UI Agent | `T1-2` | `src/styles/tokens.css`, `src/ui/HudLayout.tsx`, `TopBar.tsx`, `BottomCapsule.tsx` | 符合 Section 5 零漸層簡約風格、視口占比 ≥ 85%、面板可收合 |
| **`T4-2`** | E4 簡約 UI | 實作左側實物材料型錄欄（中／日／英＋色點）與右側即時彎管參數計算器 | UI Agent | `T4-1`, `T1-3` | `src/ui/MaterialDock.tsx`, `BendingPanel.tsx` | 數值採等寬 `tabular-nums`，含 360° 警戒計量條與即時讀數 |
| **`T4-3`** | E4 簡約 UI | 實作教學步驟進度條、現場眉角卡、防呆 Toast 與滑出式驗收評分報告抽屜 | UI Agent | `T4-1` | `src/ui/MissionGuide.tsx`, `ExamReportDrawer.tsx`, `ToastHost.tsx` | 點擊違規項可觸發 Store 飛鏡事件，支援雙模式切換 |
| **`T5-1`** | E5 整合發版 | 建置 3 大 MVP 關卡資料檔並打通「組裝 → 彎管 → 檢核 → 飛鏡高亮」全流程 | Orchestrator | `G2`, `T3-2`, `T3-4`, `T4-2`, `T4-3` | `src/data/levels/*`, `src/App.tsx` | LV.01～LV.03 教學與實戰模式皆可完整遊玩並正確計分 |
| **`T5-2`** | E5 整合發版 | 撰寫並執行 Playwright E2E、零貼圖（`textures===0`）與 Draw Calls 壓測 | QA Agent | `T5-1` | `tests/e2e/*` | 全套 L1–L4 測試綠燈，`textures===0`、`calls<=120`、`triangles<=80k` |
| **`T5-3`** | E5 整合發版 | 設定 Cloudflare Pages／GitHub Pages 自動部署與單檔離線建置腳本 | Orchestrator | `T5-2` | `.github/workflows/deploy.yml`, `README.md` | 產出線上純靜態網址可免登入開啟，且 `build:single` 產出可用單檔 |

---

## 10. Claude Agent 協作與分工架構（Agent Orchestration）

依本專案「中小型 3D 工程互動應用」的規模，採 **「1 名主控（Orchestrator）＋ 5 種專職 Subagent」** 編制。此編制剛好對應五大獨立知識領域（實物查證、純數學引擎、3D 幾何、遊戲化 UI、獨立 QA），且每個 Agent 擁有互斥的檔案目錄，**徹底避免平行編輯衝突**。

### 10.1 Agent 編制與權責表
| Agent 角色 | 建議模型級別 | 工具權限 | 專屬檔案所有權（File Ownership） | 核心職責與紅線 |
| :--- | :--- | :--- | :--- | :--- |
| **1. Orchestrator（主控／架構師）** | Claude Opus / Sonnet | 全權限＋派工 | `src/types/*`, `src/store/*`, `src/App.tsx`, 根設定檔 | 鎖定介面契約、依賴排程派發 Subagent、主持 Gate 1／Gate 2 人類核對、整合收尾 |
| **2. Catalog Researcher（實物查證員）** | Claude Sonnet | 聯網查詢＋僅寫入資料檔 | `docs/REAL_ASSET_SPECS.md`, `src/data/catalog/*`, `src/data/rules/*` | 查證真實廠牌型錄尺寸；**遇不明尺寸立刻回報主控問人類，嚴禁腦補** |
| **3. Core Engine Dev（數學與法規工程師）** | Claude Sonnet / Opus | 寫碼＋跑 Vitest | `src/core/bending/*`, `snapping/*`, `collision/*`, `validator/*`, `tests/unit/*`, `tests/integration/collision*` | 專注純 TS 工程數學、BVH 碰撞與安裝順序 DAG；嚴禁引入 React 或 UI 邏輯 |
| **4. 3D BIM Dev（參數化建模與場景工程師）** | Claude Sonnet | 寫碼＋跑測試 | `src/core/geometry/*`, `src/scene/*`, `src/data/equipment/*` | 依核准規格檔建構零貼圖 BIM 模型、輪廓線與快捷鍵；嚴禁載入任何圖片貼圖 |
| **5. UI / Gamification Dev（簡約遊戲化介面師）** | Claude Sonnet | 寫碼＋檢視預覽 | `src/styles/*`, `src/ui/*` | 嚴格實作 Section 5 設計系統與 `ui_style_reference.html` 風格；絕不寫業務運算進 UI |
| **6. QA / Verifier（獨立品質驗收員）** | Claude Sonnet / Haiku | 唯讀主程式＋寫測試／跑驗證 | `tests/e2e/*`, `docs/QA_REPORT.md` | 獨立驗證所有卡片 AC、執行 L1–L4 自動測試、稽核 `textures===0` 與 Anti-Hallucination 清單 |

### 10.2 平行運作節奏（Wave Execution）
- **Wave 0（串行查證）**：派發 `Catalog Researcher` 平行跑 `T0-1` ＋ `T0-2` → **停在 Gate 1 請人類審核規格表**。
- **Wave 1（契約鎖定）**：`Orchestrator` 完成 `T1-1`、`T1-2`（鎖死 `src/types/` 與 Store 契約）；`Researcher` 同步完成 `T1-3`。
- **Wave 2（三線最大平行）**：同時派發 `3D BIM Dev`（`T2-1`～`T2-5`）、`Core Engine Dev`（`T3-1`～`T3-4`）、`UI Dev`（`T4-1`～`T4-3`）各自在專屬目錄平行開發並自跑單元測試 → **3D 線停在 Gate 2 請人類用 Catalog Inspector 驗收實物外觀**。
- **Wave 3（整合與獨立驗收）**：`Orchestrator` 完成 `T5-1` 串接 3 大關卡 → 派發 `QA / Verifier` 獨立執行 `T5-2`（Playwright E2E ＋ 零貼圖／面數稽核）→ `Orchestrator` 完成 `T5-3` 部署。

### 10.3 建議放置於專案根目錄的 `CLAUDE.md` 執行守則範本
交付給 Claude Code 開始專案時，請將以下規範建立為專案根目錄的 `CLAUDE.md`，確保所有主控與子 Agent 一致遵守：

```markdown
# CLAUDE.md — 半導體化學系統 3D 遊戲化電線配管教學系統執行憲法

## 1. 最高鐵律：禁止臆測實物（Anti-Hallucination Rule）
- 所有電線配管材料（僅限 EMT E19–E63／RSG G16–G54 體系：Panasonic / 島田電機 / 星和電機 / ネグロス電工）、彎管器參數（**CACTUS カクタス SB 系**）與設備（CDS / VMB）必須依據 `docs/REAL_ASSET_SPECS.md` 中已查證的真實型錄尺寸（mm）建立。
- 若查不到明確尺寸或結構樣式，**立刻停下並向人類提問**，絕不可自行猜測外型或隨意編造數據。
- Phase 0（Gate 1）與 Phase 2（Gate 2）為強制人類核准節點，未獲同意禁止跨階段實作。

## 2. 視覺與效能紅線
- **零貼圖原則**：禁止引入任何 PNG/JPG/WebP 貼圖檔或外部材質包（`renderer.info.memory.textures === 0`）。
- **BIM 無漸層簡約風**：所有 3D 著色與 UI 面板嚴禁使用漸層色；UI 嚴格遵循 `src/styles/tokens.css` 與視口 ≥ 85% 原則，工程數值一律使用 `tabular-nums` 等寬字體。
- **效能預算**：單一關卡 Draw Calls ≤ 120、總三角形數 ≤ 80,000，重複零件使用 `InstancedMesh`。

## 3. 架構邊界與檔案所有權
- `src/core/` 必須維持純 TypeScript，**禁止 import React 或任何 UI 元件**。
- `src/data/` 為唯一資料來源（Single Source of Truth），禁止將法規門檻或管徑尺寸硬編碼在渲染或檢核邏輯中。
- 多 Agent 平行作業時，只允許修改各自卡片指定的 `Owned Files`；若需更動 `src/types/` 或 `src/store/` 契約，必須退回 Orchestrator 統一更新。

## 4. 完卡與階段測試驗證指令（嚴格遵守 Section 8 分層與分片規範）
- **單卡完卡（< 15s）**：`npx tsc --noEmit` ＋ 對應模組 `vitest run`（Core 覆蓋率行 ≥ 90%、分支 ≥ 85%）。
- **涉及 3D 幾何／碰撞**：必跑 `npm run test:int`（驗證 Box3 誤差 ≤ 1mm、0 NaN、BVH 真實 3D 貫穿與 150mm 間距）。
- **本機全量驗證**：`npm run test:all`（`typecheck → test:unit → test:int → test:e2e --workers=2`）。
- **CI／發版全量分片（3-Shard Parallel，總耗時 < 2 分鐘）**：
  - Shard 1：Static + Unit + Headless 3D Integration (`vitest --pool=threads --coverage`)
  - Shard 2：Playwright E2E `--shard=1/2` (`01-smoke-catalog`, `02-viewport-shortcuts`, `05-perf-zero-texture`)
  - Shard 3：Playwright E2E `--shard=2/2` (`03-level-guided`, `04-level-exam-scoring`)
  - 任一 Shard 紅燈或違反 `textures===0`／`calls<=120`／`triangles<=80k` 一律阻擋合併。
```

---

## 11. 總驗收清單（Final Definition of Done）

- [ ] **實物寫實度**：所有設備與電線配管料件皆通過 Gate 1 規格表與 Gate 2 視覺預覽，零 AI 臆測。
- [ ] **現代簡約遊戲化 UI**：符合 [ui_style_reference.html](file:///Users/juice/.gemini/antigravity/brain/3f29eefd-0bde-403a-8836-15d1e1ef2975/ui_style_reference.html) 的簡約平塗懸浮 HUD、等寬工程讀數、360° 警戒計量條與驗收評分報告。
- [ ] **零貼圖與普通電腦流暢度**：`textures === 0`、`Draw Calls <= 120`、一般筆電穩定 60 FPS。
- [ ] **混合操作與快捷鍵**：支援支撐組裝＋參數彎管、滑鼠與 CAD/Blender 風格快捷鍵、中／日／英術語對照。
- [ ] **法規與順序自動檢核**：L1–L4 自動測試全數通過，可精準抓出累計彎角 > 360°、彎曲半徑 < 6D、碰撞／開門淨空、安全間距不足、安裝順序錯誤、防爆區誤選 EMT 或混接配件、缺少 EYS 密封與支持間距不符。
- [ ] **純網頁零門檻部署**：可於 Cloudflare Pages / GitHub Pages 免登入免資料庫直接運作，並支援單檔離線打包。
