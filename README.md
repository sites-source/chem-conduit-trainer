# 半導體化學系統（CDS／VMB）3D 遊戲化電線配管教學系統

純前端靜態網頁（Vite + React + Three.js），免資料庫、免登入、零貼圖。

## 本機啟動

需要 Node.js 20 以上（建議 22 LTS）。

```bash
git clone https://github.com/sites-source/chem-conduit-trainer.git
cd chem-conduit-trainer
npm install
npm run dev
```

啟動後用瀏覽器開啟：

| 網址 | 內容 |
| :-- | :-- |
| http://localhost:5173/ | 主畫面（預設非防爆場景 NX-4200） |
| http://localhost:5173/?scene=EX-4200 | 防爆場景（另有 `NX-3600`、`EX-3600`） |
| http://localhost:5173/?view=inspector | Catalog Inspector：逐一檢視零件與機台（Gate 2 審核） |
| http://localhost:5173/?view=inspector&item=shimada-SFT-36H | 直接開啟指定零件 |

停止伺服器：在終端機按 `Ctrl+C`。

## 其他指令

| 指令 | 用途 |
| :-- | :-- |
| `npm run build` | 建置靜態網站到 `dist/` |
| `npm run build:single` | 打包成單一離線 HTML（`dist-single/index.html`） |
| `npm run test:all` | 型別檢查＋單元＋整合＋瀏覽器 E2E 全量測試 |

規格與決議紀錄：`docs/implementation_plan.md`、`docs/REAL_ASSET_SPECS.md`、`docs/GATE2_REVIEW.md`。
