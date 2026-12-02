# CLAUDE.md — 半導體化學系統 3D 遊戲化電線配管教學系統執行憲法

> 規格來源：`docs/implementation_plan.md`（主計畫書 V2.7）與 `docs/ui_style_reference.html`（視覺基準）。
> 實物尺寸唯一依據：`docs/REAL_ASSET_SPECS.md`（須經 Gate 1 人類核准後方可引用）。

## 0. 目前階段狀態（Orchestrator 維護）
- Wave 0：✅ Gate 1 已由人類核准（2026-12-01）。
- Wave 1（T1-1／T1-2／T1-3）：✅ 完成（tsc 0 錯、unit 362 綠、E2E 00-boot 綠、build:single 可產出）。
- Wave 2（2A 3D／2B Core／2C UI）：✅ 完成；✅ Gate 2 已由人類核准（全部依建議，見 `docs/GATE2_REVIEW.md`）。
- Wave 3：✅ T5-1 關卡整合（LV01–LV03 參考解答零 fail）、✅ T5-2 E2E 01–05＋`docs/QA_REPORT.md`（BUG-01 已修，19/19 綠）、✅ T5-3 CI 3-Shard＋GitHub Pages 部署 workflow。
- 待人類：GitHub Settings → Pages → Source 設為「GitHub Actions」；確認區界密封距離 `rules.seal.boundaryMaxMm = 3050`（NEC 類比假設值）。

### Gate 1 人類決議摘要（細節見 `docs/REAL_ASSET_SPECS.md` §7A、§10、§11）
- **EMT 不現場彎管**：方向變化一律用 Panasonic DS03 90° 成品彎頭；EMT 偏移用兩個 90° 彎＋カップリング。彎管練習只針對 RSG。
- **RSG 彎曲半徑＝CACTUS BS-G 鞋模中心半徑**（BS-G16〜G54）；不採 6×ID 規則；扣除值／伸長量用幾何公式計算並標示「計算值」。
- 線槽夾持：上緣 QRPS1／QRPV1、下緣 K10L（標示「公司實務作法，非原廠應用例」）；**蝴蝶夾＝パイラッククリップ**。吊りボルト只用 W3/8。
- 防爆：島田 STH-1（ハブ位置近似）＋SFT/SFG/SFD-□H，RSG 連接用 SNP ニップル＋SUM ユニオン。
- 4 個場景 `NX-4200`／`NX-3600`／`EX-4200`／`EX-3600`，天花板 6400，化學層吊架頂 3550；配置見 `docs/SCENE_LAYOUT_ASSUMPTIONS.md`（設計假設值，`sourceRef.kind = 'design-assumption'`）。
- VMB 為公司圖面 F23P2 VMB RACK（框架 846×2400），箱體尺寸為比例估算模擬值。

## 1. 最高鐵律：禁止臆測實物（Anti-Hallucination Rule）
- 所有電線配管材料（僅限 EMT E19–E63／RSG G16–G54 體系：Panasonic / 島田電機 / 星和電機 / ネグロス電工）、彎管器參數（**CACTUS カクタス SB 系**）與設備（LCP / CDS / 雙 VMB RACK / 緩衝槽）必須依據 `docs/REAL_ASSET_SPECS.md` 中已查證的真實型錄尺寸（mm）建立。
- 管路範圍紅線：**EMT 上限 E63、RSG 上限 G54，不納入可撓金屬管**。EMT 與 RSG 配件嚴禁混接。
- 線槽（ネグロス QR 系列，親桁高 100mm）**僅存在於非防爆區**；防爆區全採 RSG＋EYS＋防爆盒，不設開放線槽。
- 若查不到明確尺寸或結構樣式，**立刻停下並向人類提問**，絕不可自行猜測外型或隨意編造數據。
- 每筆料件資料必附 `sourceRef`（型錄 URL／型錄頁碼）；規格表中標記為「⚠ 未確認」的數值不得寫入 `src/data/`。
- Phase 0（Gate 1）與 Phase 2（Gate 2）為強制人類核准節點，未獲同意禁止跨階段實作。

## 2. 視覺與效能紅線
- **零貼圖原則**：禁止引入任何 PNG/JPG/WebP 貼圖檔或外部材質包（`renderer.info.memory.textures === 0`）。
- **BIM 無漸層簡約風**：所有 3D 著色與 UI 面板嚴禁使用漸層色；UI 嚴格遵循 `src/styles/tokens.css` 與視口 ≥ 85% 原則，工程數值一律使用 `tabular-nums` 等寬字體。
- **效能預算**：單一關卡 Draw Calls ≤ 120、總三角形數 ≤ 80,000，重複零件使用 `InstancedMesh`；管體圓周 12–16 段、彎弧 6–8 段。
- **單位**：資料層一律 mm；渲染層 `SCALE = 0.001`（1 Three.js unit = 1000 mm）。座標系：+X 寬（左→右）、+Y 高（樓板 Y=0 向上）、+Z 深（機台背面→操作側）。

## 3. 架構邊界與檔案所有權
- `src/core/` 必須維持純 TypeScript，**禁止 import React 或任何 UI 元件**。
- `src/data/` 為唯一資料來源（Single Source of Truth），禁止將法規門檻或管徑尺寸硬編碼在渲染或檢核邏輯中。
- 多 Agent 平行作業時，只允許修改各自卡片指定的 `Owned Files`；若需更動 `src/types/` 或 `src/store/` 契約，必須退回 Orchestrator 統一更新。

| Agent | 專屬檔案所有權（只可寫入這些路徑） | 紅線 |
| :--- | :--- | :--- |
| Orchestrator | `src/types/*`, `src/store/*`, `src/App.tsx`, 根設定檔（`package.json`, `vite.config.ts`, `tsconfig*.json`, `playwright.config.ts`, `vitest.config.ts`, `CLAUDE.md`, `.github/*`, `README.md`）, `src/data/levels/*`, `src/data/scenes/*`, `tests/unit/data.schema.test.ts`, `tests/e2e/00-boot.spec.ts` | 鎖定契約、派工、主持 Gate 1/2 |
| Catalog Researcher | `docs/REAL_ASSET_SPECS.md`, `docs/research/*`, `src/data/catalog/*`, `src/data/rules/*`, `src/data/palette.ts` | 遇不明尺寸立刻回報主控，嚴禁腦補 |
| Core Engine Dev | `src/core/bending/*`, `src/core/snapping/*`, `src/core/collision/*`, `src/core/validator/*`, `tests/unit/*`, `tests/integration/collision*` | 純 TS；禁止 React／UI 邏輯 |
| 3D BIM Dev | `src/core/geometry/*`, `src/scene/*`, `src/data/equipment/*`, `tests/integration/geometry*` | 只依核准規格建模；禁止任何圖片貼圖 |
| UI / Gamification Dev | `src/styles/*`, `src/ui/*` | 依 Section 5 與 `ui_style_reference.html`；不寫業務運算 |
| QA / Verifier | `tests/e2e/*`, `docs/QA_REPORT.md`（主程式唯讀） | 獨立驗收、稽核零貼圖與 Anti-Hallucination |

## 4. 完卡與階段測試驗證指令（嚴格遵守 Section 8 分層與分片規範）
- **單卡完卡（< 15s）**：`npx tsc --noEmit` ＋ 對應模組 `vitest run`（Core 覆蓋率行 ≥ 90%、分支 ≥ 85%）。未跑過指定測試指令的卡片不得標記完成。
- **涉及 3D 幾何／碰撞**：必跑 `npm run test:int`（驗證 Box3 誤差 ≤ 1mm、0 NaN、BVH 真實 3D 貫穿與 150mm 間距）。
- **本機全量驗證**：`npm run test:all`（`typecheck → test:unit → test:int → test:e2e --workers=2`）。
- **CI／發版全量分片（3-Shard Parallel，總耗時 < 2 分鐘）**：
  - Shard 1：Static + Unit + Headless 3D Integration（`npx tsc --noEmit && npx vitest run --pool=threads --coverage`）
  - Shard 2：Playwright E2E `--shard=1/2`（`01-smoke-catalog`, `02-viewport-shortcuts`, `05-perf-zero-texture`）
  - Shard 3：Playwright E2E `--shard=2/2`（`03-level-guided`, `04-level-exam-scoring`）
  - Playwright CI：`retries: 1`、`trace: 'on-first-retry'`、`screenshot: 'only-on-failure'`；WebGL 啟動參數 `--use-gl=angle --use-angle=swiftshader`。
  - 任一 Shard 紅燈或違反 `textures===0`／`calls<=120`／`triangles<=80k` 一律阻擋合併。

## 5. 各 Wave 放行門檻（摘自計畫書 8.5）
| Wave | 放行條件 |
| :--- | :--- |
| 0 | `REAL_ASSET_SPECS.md` 覆蓋 EMT/RSG/CACTUS SB/機台，來源 URL 100% 可追溯，疑問清單獲人類核准（Gate 1） |
| 1 | `tsc --noEmit` 0 錯；`data.schema` 與 `store` 測試 100% 綠；空 Playwright 冒煙可啟動 WebGL |
| 2A | 邊界盒誤差 ≤ 1mm、0 NaN、`textures===0`；Catalog Inspector 通過 Gate 2 |
| 2B | `bending/snapping/validator` 覆蓋率 ≥ 90%；XY 貫穿／XZ 繞行／650mm 門淨空測試 100% 準確 |
| 2C | UI 編譯 0 錯、快捷鍵與面板切換通過、視口 ≥ 85% |
| 3 | 3 Shard 全綠、Core ≥ 90%、LV.01–03 全通、效能預算達標、`build:single` 單檔可離線運作 |
