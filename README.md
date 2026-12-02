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
| http://localhost:5173/ | 主畫面（預設 LV.01／NX-4200） |
| http://localhost:5173/?level=LV02&scene=NX-3600 | 指定關卡與場景（LV01／LV02：`NX-4200`、`NX-3600`；LV03：`EX-4200`、`EX-3600`） |
| http://localhost:5173/?view=inspector | Catalog Inspector：逐一檢視零件與機台（Gate 2 審核） |
| http://localhost:5173/?view=inspector&item=shimada-SFT-36H | 直接開啟指定零件 |

停止伺服器：在終端機按 `Ctrl+C`。

## 其他指令

| 指令 | 用途 |
| :-- | :-- |
| `npm run build` | 建置靜態網站到 `dist/` |
| `npm run build:single` | 打包成單一離線 HTML（`dist-single/index.html`） |
| `npm run test:all` | 型別檢查＋單元＋整合＋瀏覽器 E2E 全量測試 |

## 關卡

| 關卡 | 內容 |
| :-- | :-- |
| LV.01 | 非防爆區 EMT E25 上管至 QR 線槽（DS03 成品彎、QRPS1＋パイラッククリップ） |
| LV.02 | 雙管並列、XZ 平面繞行排氣風管、K10L 夾線槽下緣 |
| LV.03 | 防爆區 RSG G22：CACTUS BS-G22 彎管、穿牆區界密封、STH-1＋SFT（Ex d 50 mm） |

教學模式有鬼影與「示範解答」；按「提交驗收」取得 0–100 分與逐條法規依據。

## 部署

推送到 `main` 且 CI（3 個 Shard）全綠後，`.github/workflows/deploy.yml` 會自動部署到 GitHub Pages，並附上離線單檔 `offline.html`。
首次使用請到 GitHub 倉庫 Settings → Pages → Source 選「GitHub Actions」。

規格與決議紀錄：`docs/implementation_plan.md`、`docs/REAL_ASSET_SPECS.md`、`docs/GATE2_REVIEW.md`。
