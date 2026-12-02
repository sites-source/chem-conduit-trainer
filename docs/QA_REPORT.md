# QA 獨立驗收報告（T5-2）

- 驗收日期：2026-12-02　驗收者：QA / Verifier Agent（主程式唯讀）
- 受測版本：`3135d4a`（T5-1 UI 整合）＋本卡新增 `tests/e2e/01–05*.spec.ts`、`tests/e2e/helpers.ts`
- 環境：Linux、Node／Vite 8.4.0、Playwright 1.63.0 Chromium（`--use-gl=angle --use-angle=swiftshader`），vite preview :4173

## 1. 結論摘要

**Wave 3 放行判定：未通過（1 個產品缺陷阻擋 Shard 2）。**
其餘項目都通過：型別、單元、整合、關卡流程、效能、零貼圖、單檔離線版。
唯一的紅燈是 drei `<Html>` 標籤卸載時丟出未捕捉的 `removeChild` 錯誤（BUG-01）。它讓 `01-smoke-catalog` 的 2 個測試穩定失敗（3/3 次重跑都失敗，不是 flaky）。

| # | 檢查項目 | 結果 | 數據 |
| :-- | :-- | :-- | :-- |
| 1 | `tsc --noEmit` | ✅ PASS | 0 錯（含新 E2E 檔） |
| 2 | `test:unit` | ✅ PASS | 6 檔／475 測試，0.55 s |
| 3 | `test:int`（3D 幾何／BVH 碰撞） | ✅ PASS | 2 檔／219 測試，0.52 s |
| 4 | Shard 1 `test:shard1`（tsc＋vitest threads＋coverage） | ✅ PASS | 8 檔／694 測試，5.6 s；全域覆蓋率：行 98.81%、分支 90.64%、函式 98.25%、敘述 97.82% |
| 5 | `test:e2e --workers=2`（`npm run test:all` 內） | ❌ FAIL | 19 測試：17 綠、2 紅（皆為 BUG-01）；56.6 s |
| 6 | E2E 01-smoke-catalog | ❌ FAIL 2/4 | 首頁冒煙 ✅、?item= 深連結 ✅；Inspector 全料件巡檢 ❌（BUG-01）；頂部列跨區切換關卡 ❌（BUG-01） |
| 7 | E2E 02-viewport-shortcuts | ✅ PASS 5/5 | 右鍵 Orbit／滾輪縮放、1–6／0、Tab、B、H、P、C、X/Y/Z、材料欄＋點擊放置、Ctrl+Z/Y/Shift+Z、↶↷，UI aria-pressed 同步 |
| 8 | E2E 03-level-guided | ✅ PASS 3/3 | LV01 逐步推進 5 步＋鬼影＋眉角卡 → PASS 100；示範解答 → PASS 100；LV02 NX-3600（頂部列切換）→ PASS 100 |
| 9 | E2E 04-level-exam-scoring | ✅ PASS 3/3 | EMT 進防爆區 → `zone.emt-in-ex` FAIL＋條文＋點擊飛鏡；Ctrl+Z 修正 → PASS；TW_CNS／JP_JIS 切換後重新提交；EX-3600 空場景顯示「未接通」、示範解答 PASS |
| 10 | E2E 05-perf-zero-texture | ✅ PASS 3/3 | 見 §2；最高 calls 33／120、triangles 9,734／80,000、textures 0 |
| 11 | (a) 零貼圖／無點陣圖 | ✅ PASS | `src/`、`public/`、`dist*/` 都沒有 png/jpg/webp/gif/hdr/ktx2；沒有 TextureLoader、CanvasTexture、DataTexture、useTexture、Environment、drei `<Text>`；drei 只用 `Html`、`OrbitControls`；build 產物沒有 `data:image`。（`supports.ts` 的 `*_su.jpg` 只是 sourceRef 文件名字串，不是匯入） |
| 12 | (b) 無漸層 | ✅ PASS | `src/styles`、`src/ui`、`src/scene`、`main.css` 都沒有 `gradient`（只有 hud.css 的紅線註解） |
| 13 | (c) `src/core` 無 React | ✅ PASS | 沒有 `.tsx`；沒有 react、react-dom、@react-three、ui、scene、store 的 import |
| 14 | (d) sourceRef 可追溯 | ✅ PASS | 189 筆（12 管、6 鞋模、167 零件、4 機台）：187 筆是 `catalog` 且有 http(s) URL；`vmb-rack-f23p2`＝`company-drawing`（附 PDF 檔名）；`tank-bund`＝`design-assumption` |
| 15 | (e) 防臆測抽查 | ✅ PASS | 抽查 13 項、60+ 個數值，與 `docs/research/*.md` 全部一致；⚠ 未確認值沒有被當作型錄值寫入（§4） |
| 16 | (f) `build:single` 離線單檔 | ✅ PASS | `dist-single/index.html` 1.38 MB（4.9 s）；file:// 開首頁、`?level=LV03&scene=EX-4200`（示範解答 → PASS）、`?view=inspector`：各 1 個 canvas，WebGL 正常，textures 0，0 錯誤，0 外部請求 |

## 2. 效能預算（05-perf-zero-texture，SwiftShader，1280×720）

| 關卡／場景 | 狀態 | textures | draw calls | triangles | geometries |
| :-- | :-- | --: | --: | --: | --: |
| LV01 NX-4200 | 空場景（教學，含鬼影） | 0 | 24 | 2,766 | 22 |
| LV01 NX-4200 | 參考解答（教學） | 0 | 29 | 5,668 | 29 |
| LV01 NX-4200 | 已提交 | 0 | 29 | 5,668 | 29 |
| LV01 NX-4200 | ＋BIM 配色＋人模 | 0 | 31 | 5,716 | 37 |
| LV01 NX-4200 | 實戰模式 | 0 | 31 | 5,716 | 37 |
| LV02 NX-3600 | 空場景（教學） | 0 | 24 | 2,942 | 22 |
| LV02 NX-3600 | 參考解答（教學） | 0 | 29 | 9,686 | 29 |
| LV02 NX-3600 | ＋BIM 配色＋人模 | 0 | 31 | 9,734 | 37 |
| LV03 EX-4200 | 空場景（教學） | 0 | 25 | 2,514 | 23 |
| LV03 EX-4200 | 參考解答（教學） | 0 | 31 | 5,442 | 31 |
| LV03 EX-4200 | ＋BIM 配色＋人模 | 0 | 33 | 5,490 | 40 |
| **預算** | | **0** | **≤ 120** | **≤ 80,000** | — |

註：`renderer.info.render` 是最後一幀、預設自由視角下的數字（已經過 frustum culling），不是整個場景的理論總量。最高只用到預算的 28%（calls）和 12%（triangles），餘裕充足。

## 3. 分片（3-Shard）結果與耗時

| Shard | 指令 | 實際分到的規格檔 | 結果 | 牆鐘時間 |
| :-- | :-- | :-- | :-- | --: |
| 1 | `npm run test:shard1` | Vitest 8 檔（unit＋integration＋coverage） | ✅ 694／694 | 5.6 s |
| 2 | `npx playwright test --shard=1/2` | **00-boot、01-smoke-catalog、02-viewport-shortcuts**（10 測試） | ❌ 8 綠／2 紅（BUG-01） | 28.7 s（含 build＋preview） |
| 3 | `npx playwright test --shard=2/2` | **03-level-guided、04-level-exam-scoring、05-perf-zero-texture**（9 測試） | ✅ 9／9 | 33.7 s |

- 三個分片平行跑，總時間約 34 s，符合 < 2 分鐘的目標。
- **分片與計畫書不一致**：計畫 §8.4 要求 Shard 2＝01／02／05、Shard 3＝03／04。Playwright `--shard` 是依測試數量平均切分（`fullyParallel: true`），實際結果是 05 被分到 Shard 3。目前兩個分片的耗時很平均，所以影響不大。如果要嚴格照計畫分，需要由 Orchestrator 修改設定，例如：
  1. `.github/workflows/ci.yml` 的 matrix 改成明確列檔：`npx playwright test 00 01 02 05` 和 `npx playwright test 03 04`；或
  2. `playwright.config.ts` 拆成兩個 project（`testMatch`），CI 用 `--project` 選。

  兩種做法都會動到 Orchestrator 擁有的檔案，QA 不自行修改。
- `npm run test:all` 本機全量（typecheck → unit → int → e2e --workers=2）總時間 63 s。

## 4. 防臆測（Anti-Hallucination）抽查

`REAL_ASSET_SPECS.md` 中標記 ⚠ 的值逐項比對 `src/data/`：

| ⚠ 項目 | src/data 狀況 | 判定 |
| :-- | :-- | :-- |
| EMT 管厚公差（§1.2） | 資料沒有管厚公差欄位，只用公稱 t | ✅ |
| BS-C19 R107/105（待決） | 只建了 BS-G16〜G54 鞋模，沒有 C 系列 | ✅ |
| G54 ノーマルベンド L345 與 R+L2=335 矛盾 | `fittings.ts` 採 R235／L335，並附 Gate 1 Q12 決議註記 | ✅（已核准） |
| CACTUS 扣除值／伸長量（未公開） | 資料層沒有早見表，由公式計算 | ✅ |
| 星和電機（查無產品） | 沒有任何星和料件 | ✅ |
| 緩衝槽 900×800×300、機台開孔／端口位置 | `kind: 'design-assumption'`，有說明註記（Gate 1 Q21／Q22） | ✅（已核准標示） |
| D2T100、QRPS1 適用管徑上限 | 沒有 D2T 料件；QRPS1 只建核實尺寸 | ✅ |

數值抽查，全部一致：

| 料件 | 比對值 | 依據 |
| :-- | :-- | :-- |
| E19–E63（6 種） | OD／公差／t／ID／定尺 3660／kg/m | REAL_ASSET_SPECS §1.2 |
| G16–G54（6 種） | OD 21.0–59.6、±0.3、t、ID、螺紋 14／11 山、有效長 | §1.1 |
| BS-G16〜G54 | 中心 R 100/120/150/180/220/240、內 R 90/104/131/161/193/212 | T0-1d |
| DF1122 | OD 31、L 44 | T0-1a §3a |
| DF1222 | 對邊 33、厚 3.6、缺口 5 | T0-1a |
| STH-1 | 200×150×H120、本體到法蘭 97、腳厚 10、230×115－φ9 | T0-1e |
| SFT-22H／SFD-22H | OD 35、78／100；85／120、蓋 65 | T0-1b |
| SUM-22L | φd 20.5、S1 21、S2 17、對邊 41、最大 43、L 58 | T0-1e |
| SNP-22 | L 50、螺紋 19 | T0-1e |
| QR30 | W 300、定尺 3000、親桁 100、t 2.0 | T0-1c |
| 25C22C | H 48、帶寬 14、M5×20 | T0-1c |
| K10L | 寬 29、φ14 | T0-1f |
| DC25DC22 | 43／33 | T0-1c |

另外，`nitto-*KOG` 拉線盒（日東工業）不在 CLAUDE.md 列的四家廠牌內，但 REAL_ASSET_SPECS 有收錄（T0-1b §4），並附官方 URL，所以判為合規。

## 5. 產品缺陷

### BUG-01【嚴重度：中／阻擋放行】drei `<Html>` 標籤卸載時丟出未捕捉錯誤 `NotFoundError: Failed to execute 'removeChild' on 'Node'`

- **影響**：
  - Catalog Inspector（Gate 2 審核頁）：載入後第一次切換項目一定觸發。
  - 主程式：從防爆場景切到非防爆關卡時觸發（區界牆的兩個 `<Html>` 標籤被卸載）。
  - 頁面沒有白屏，後續操作也正常，但違反「全程 pageerror === 0」的放行條件，造成 Shard 2 紅燈。
- **重現步驟（Inspector）**：
  1. 開 `/?view=inspector`（預設 E25），或 `/?view=inspector&item=tank-bund`。
  2. 點清單任一其他項目（例如 G16）→ 主控台出現 pageerror；之後再切換不會重複出現。
- **重現步驟（主程式）**：
  1. 開 `/?level=LV03&scene=EX-4200`。
  2. 頂部列「關卡」選 LV.01 → pageerror。
- **dev build 堆疊**：
  - 先出現 3 次 `Attempted to synchronously unmount a root while React was already rendering`，對應 Inspector 的 3 個尺寸標籤 `<Html>`。
  - 接著 `removeChildFromContainer ← commitDeletionEffectsOnFiber` 丟出 NotFoundError。
- **推測原因**：drei 10.7.9 的 `<Html>` 每個標籤都自建一個 ReactDOM root。標籤卸載時，在 R3F reconciler 的 commit 中同步呼叫 `root.unmount()`，與 React 19 衝突。觸發點：
  - `CatalogInspector` 的 `<Stage key={item.id}>` 換 key 整棵重掛（`DimensionAnnotations`、機台端口標籤）；
  - `BimScene` 的區界牆標籤與 `Interaction` 的碰撞標籤卸載。
- **建議修正**（3D BIM Dev 負責，`src/scene/*`）：
  - Stage 不要用 key 重掛 `<Html>`，改成固定掛載、只更新內容和位置；或
  - 尺寸／區界標籤改成 Canvas 外的 DOM 疊層（用 `Vector3.project` 算位置）；或
  - 升級／鎖定已修正此問題的 drei 版本後重測。
- **回歸測試**：`01-smoke-catalog.spec.ts` 中的「select every EMT/RSG…」與「top-bar level/scene switching…」。

### OBS-01【嚴重度：低／UX】驗收報告抽屜蓋住「提交驗收」按鈕

抽屜是 `top:0; bottom:0` 全高、寬 320px，打開時剛好蓋住右上角的提交鈕。使用者想重新提交，必須先按「關閉」或「返回 3D 場景調整」。

- 這符合 §5.3-5「滑出式抽屜」的描述，所以列為觀察，不算缺陷。
- 可以考慮把抽屜改成從 topbar 下方開始，或在抽屜內加「重新提交」按鈕。
- 04 規格目前以「先關抽屜再提交」的真實流程處理。

## 6. 穩定性（Flaky）觀察

- `npx playwright test --repeat-each=3 --workers=2`：54 次執行，51 綠、3 紅。紅的 3 次都是 BUG-01（Inspector 巡檢，當時還沒加跨區切換測試），屬於穩定重現，不是 flaky。其他規格 3/3 次全綠，沒有發現 flaky。
- 畫面差異斷言（Orbit、縮放、1–6 視角、H 淨空、飛鏡）都先確認「靜止時連續兩幀完全相同」才判斷差異。SwiftShader 下表現穩定。
- 02 的「1–6 視角」測試每個視角都截圖，單測約 11–12 s，是最慢的 E2E；仍在 30 s 逾時內。
- Playwright 在 `CI` 環境才會 `retries: 1`；本機 `retries: 0`，以上結果都沒有重試。

## 7. 新增測試檔與測試方式

| 檔案 | 互動方式 | Store 掛鉤用途 |
| :-- | :-- | :-- |
| `01-smoke-catalog.spec.ts` | 點擊 Inspector 清單 26 項（EMT×6、RSG×6、SFT／SFG／SFD、STH-1、D1／D2、QR30、QRPS1／K10L、25C22C、CDS／VMB／LCP／TANK）；頂部列下拉切換關卡／場景 | 只讀 `__DEBUG_RENDERER_INFO__` |
| `02-viewport-shortcuts.spec.ts` | 真實滑鼠（右鍵拖曳、滾輪、左鍵放置）與鍵盤；材料欄卡片 → 畫布點擊放置 C 型鋼 | 只用來斷言 |
| `03-level-guided.spec.ts` | 模式切換、示範解答、頂部列切換 LV02／NX-3600、提交 | 逐步驗證時用 `addEntity` 加入「該步」解答實體（3D 精準點擊需要相機投影，沒有對外 API）；用 `ghostEntities` 讀鬼影，並以教學／實戰三角形數差確認鬼影有實際渲染 |
| `04-level-exam-scoring.spec.ts` | 示範解答 → 切到實戰 → 提交 → 點抽屜條目 → Ctrl+Z → 提交；TW／JP 規程按鈕 | 防爆區 UI 不提供 EMT，所以用 `updateEntity` 把主管改成 E25 |
| `05-perf-zero-texture.spec.ts` | 示範解答、提交、C／P 鍵、實戰切換 | 只讀 renderer info |
| `helpers.ts` | 錯誤收集、等 WebGL／幀、store 快照 | — |

---

## 複驗（Orchestrator，修正後）

| 項目 | 結果 |
| :-- | :-- |
| BUG-01（drei `<Html>` 卸載 pageerror） | 已修：改為單一 DOM 標籤覆蓋層（`src/scene/labels.tsx`），不再為每個標籤建立 React root |
| OBS-01（報告抽屜遮住提交鈕） | 已修：抽屜標題列新增「重新提交」（`report-resubmit`） |
| `npm run test:shard1` | 694 綠；覆蓋率 行 98.81%／分支 90.64% |
| `npx playwright test --workers=2` | 19/19 綠 |
| `npm run build:single` | 成功 |
