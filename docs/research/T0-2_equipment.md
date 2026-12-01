# T0-2 設備型錄查證（Sub-fab 化學品供應室）

> 查證日：2026-12-01｜研究員：Catalog Researcher (T0-2)
> 原則：所有數值皆附來源 URL；查無者標「⚠ 未確認」並列出搜尋過的關鍵字。英制換算以 1 in = 25.4 mm 計（廠商原文已附 mm 者直接引用）。
> 信心度：**高**＝原廠 datasheet 原文；**中**＝原廠網頁／標準相關廠商文件轉述；**低**＝經銷/市集列表或搜尋摘要（頁面本身無法直接開啟）、或非 SEMI 來源。

---

## 0. 重要結論速覽

1. **CDS-01 寬度 1500 mm 偏窄**：已查到的「櫃內放置雙 200L/55gal 桶」實例，寬度皆在 **1848–2200 mm**、深 **914–1500 mm**、高 **2000–2242 mm**。1500×900×2000 只與「不含桶」的單引擎泵浦櫃（ChemFlex 1000：1524×762×2185）接近。
2. **CDS 排氣口實查為 6"（≈152 mm）或 4"（≈102 mm）**，未見 Ø180 mm 實例。Air Liquide ChemFlex IC 為「雙 6" 排氣口」。
3. **VMB 計畫尺寸 650W 與實例吻合**（Jewellok 化學品 VMB 4 stick：W650），但實例深度 275–488 mm、高度差異大（壁掛箱 711–940 mm；落地全高 1750 mm）。
4. **SEMI S8 EMO 安裝高度 838–1638 mm**（NKK 引用 SEMI S8；SEMI S2：距工作位置 ≤3 m）。SEMI S8 顯示器/視窗高度數值為付費內容，**⚠ 未確認**。
5. **防爆**：查到的作法是「CDA/N2 吹掃（purged）電氣艙」＋選配 UV/IR 火焰偵測與 CO2 滅火（溶劑系統），以及氣體 VMB 標示 **Class 1 Div 2（UL）**；**未查到 Ex d（耐壓防爆）用於 VMB 的實例**。
6. **200L 鋼桶（JIS Z 1601）外徑 ≤585 mm、總高 890 mm**；900 mm 換桶淨空**無文件依據**，⚠ 未確認。

---

## 1. CDS-01 雙 200L 桶化學品供應櫃

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| 外形 W×D×H（單引擎、不含桶的泵浦櫃） | 1500×900×2000 | ChemFlex 1000：1524×762×2185；ChemFlex 2000：2413×762×2185；ChemFlex 3000：2845×762×2185 | https://aes.airliquide.com/sites/aes/files/2023-02/chemflex-datasheet.pdf | 高 |
| 外形（櫃內 1 桶＋1 daytank） | — | ChemFlex IC：2439×965×2388（96"×38"×94"） | https://aes.airliquide.com/sites/aes/files/2023-02/chemflex-ic-datasheet.pdf | 高 |
| 外形（雙 55 gal 桶供應櫃） | 1500×900×2000 | Foresight CDU：72.75"W×36"D×88.25"H（原文 185×91×224 cm ≈ 1848×914×2242 mm） | https://foresighttech.com/storage/2025/10/Foresight-Technologies-CDU-Datasheet.pdf | 高 |
| 外形（雙桶，廢液收集櫃，參考） | — | ChemStar Dual Drum：1981×965×2007；Dual Tote：3023×1423×2159 | https://aes.airliquide.com/sites/aes/files/2023-03/chemstar-waste-datasheet.pdf | 高 |
| 外形（雙桶 CDM，中國廠） | — | JW-200L-CDM / JW-1000L-CDM 雙桶版：2200×1500×2000、2990×2100×2000（頁面未標單位，推定 mm） | https://www.jewellok.com/?p=4233 | 低 |
| 外形（小型/研發用） | — | ChemFlex Micro：1143×648×1778；Micro+：1651×648×1778；Micro IC：1143×648×1880 | https://aes.airliquide.com/sites/aes/files/2023-02/chemflex-micro-datasheet.pdf | 高 |
| 外形（槽車接頭亭，參考） | — | Clean Coupling Booth：1854×889×1905 | https://aes.airliquide.com/sites/aes/files/2023-03/ccb-datasheet.pdf | 高 |
| **雙桶櫃尺寸範圍（綜合）** | 1500×900×2000 | **W 1848–2200／D 914–1500／H 2000–2242**（Foresight、ChemStar、Jewellok） | 同上三筆 | 中 |
| 排氣口徑 | Ø180 | ChemFlex 1000/2000/3000：6" connection，200 SCFM typical，0.5" WC；ChemFlex IC：**Dual 6"**，0.5" WC min；ChemFlex 3000 CMP：6"，360 SCFM；CCB：6"；ChemStar／Micro：4"；Nano：2"；Foresight CDU：4" O.D. pipe | 見上列各 datasheet；CMP：https://aes.airliquide.com/sites/aes/files/2023-07/chemflex-3000-cmp-datasheet.pdf | 高 |
| 排氣口徑範圍 | Ø180 | **2"–6"（≈51–152 mm）**；含桶之大型櫃多為 6"（≈152 mm）。**Ø180 無實例** | 同上 | 高 |
| 前門 | 雙開前門 | Foresight CDU：「Interlocked front doors」；Air Liquide 系列：Door interlocks＋透明門板（Transparent door panels）；鉸鏈形式（單/雙開）datasheet 未載 | Foresight 與 ChemFlex datasheet（同上） | 中 |
| 換桶方式 | 900 mm 推車淨空 | ChemFlex IC：桶置於秤台＋roller assembly 換桶；ChemStar：選配「front-access-only」＋重載滾輪。**淨空 mm 數值 ⚠ 未確認** | ChemFlex IC／ChemStar datasheet | 中（方式）／—（數值） |
| 控制盒＋三色燈 | 頂部控制盒＋三色訊號塔 | Air Liquide：「Audible and visual warnings and alarms」、HMI；Foresight：PLC＋觸控螢幕。**頂置控制盒與三色燈塔 ⚠ 未確認（datasheet 照片未能判讀）** | ChemFlex／Foresight datasheet | 低 |
| 電氣艙 | — | 「CDA or N2-purged electrical compartment」；溶劑系統選配 UV/IR 火焰偵測＋CO2 滅火 | ChemFlex datasheet | 高 |
| 圍堵 | — | 隔間式櫃體，110% 容積圍堵；雙段洩漏偵測 | ChemFlex datasheet | 高 |
| 符合標準 | — | 「Designed for compliance with SEMI S2, S8 and S14」；Foresight：SEMI S2-0200 與 S8 | ChemFlex／Foresight datasheet | 高 |
| 電源 | — | ChemFlex：24 VDC 7A（氣動泵）；CMP：208V 3Ph 30A；Foresight：120/208 VAC 15A | 同上 | 高 |
| Utility 接頭 | — | UPW ½" Flaretek；CDA、PN2 ½" SST compression | ChemFlex datasheet | 高 |
| Kanto(關東化學)、三菱化學工程、住友、Kinetics、DAS、SEMI-Gas、Entegris、EMD(Versum) CHEMGUARD 尺寸 | — | **⚠ 未確認**。EMD CHEMGUARD GEN III 安裝手冊（含 Cabinet Installation、Exhaust 章節）存在，但伺服器 403 拒絕下載 | https://www.emdgroup.com/business-specifics/electronics/semiconductors/us/05_media/05b_technical-resources/dss-manuals/CGGENIII-BCD.pdf（403） | — |

搜尋過（未果）：「chemical dispense cabinet 200L drum dimensions」、「CHEMGUARD GENIII dimensions」、「関東化学 薬液供給装置 ドラム キャビネット 外形寸法」、「三菱ケミカルエンジニアリング OR 住友精化 OR 森松 薬液供給装置」、「Kinetics chemical dispense drum cabinet dimensions」、「Entegris OR SEMI-GAS OR DAS chemical dispense drum cabinet datasheet」。

### 1a. 200L 桶與換桶淨空

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| 200L 鋼桶（JIS Z 1601 閉口） | — | 內徑 566±2、滾箍外徑 ≤585、底緣外徑 ≤585、總高 890±5、容量 ≥212 L | https://drum.nipponsteel.com/dcms_media/other/en-A1.pdf | 高 |
| 200L 桶（美規 ANSI MH2，參考） | — | 頂/底緣徑 584、chime 處 597、高 876 | https://wikipedia.com/wiki/Oil_drums | 中 |
| 半導體 HDPE 桶（Entegris FluoroPure，182 L） | — | Ø584×953H | https://lifesciences.entegris.com/en/home/resources/reference-materials/data-sheets/datasheet-fluoropure-hpde-drum-8346.html?download=1 | 低（搜尋摘要） |
| 櫃前換桶推車淨空 | 900 | **⚠ 未確認**。未查到 SEMI S2/S8 或廠商手冊明文的 mm 值。推估參考：桶徑 585＋推車框架，900 mm 至少容納桶體通過，但「推車＋操作者」是否足夠無文件依據 | 搜尋：「drum change clearance chemical dispense cabinet drum cart」、CHEMGUARD 手冊（403） | — |

---

## 2. VMB-01/02 閥箱（Valve Manifold Box）

> 注意：網路上 VMB 型錄**大多為特殊氣體用**；化學品（液體）VMB 公開資料極少，業界亦稱 CMB（Chemical Manifold Box）或 valve box / T-box。

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| 化學品 VMB 外形（4/6/8 stick） | 650W×420D×1100H | Jewellok JW-200/100-VMB-C：4S **W650×D275×H1750**；6S W850×D275×H1750；8S W1050×D275×H1750（可客製）；PP 殼體＋透明 PVC 觀察窗、PFA 閥件、漏液警報 | https://www.globalspec.com/FeaturedProducts/Detail/ShenzhenJewellokTechnology/368377/VMB_Valve_Manifold_Box（403，取自搜尋摘要）；https://www.jewellok.com/?p=4233 | 低 |
| 氣體 VMB（半自動） | — | Air Liquide vFlow：VMB4 600×350×800；VMB6/8 800×350×800；VMB8/10 1000×350×800 | https://aes.airliquide.com/sites/aes/files/2023-07/vflow_vmb_datasheet2017-rev1.pptx.pdf | 高 |
| 氣體 VMB（全自動） | — | Air Liquide xFlow：VMB4 500×350×1400；VMB6/8 1000×350×1400 | https://aes.airliquide.com/sites/aes/files/2023-07/xflow_vmb_datasheet2013_rev1.pdf | 高 |
| 氣體 VMB | — | Exentec：27"W×19.23"D×28"H（≈686×488×711）；櫃式或盤面安裝 | https://www.exentec.net/Capabilities/Media-Supply/Gas-Supply/Valve-Manifold-Boxes | 高 |
| 氣體 VMB（SEMI-GAS 半自動 4 stick） | — | 約 37"H×22"W×12"D（≈940×559×305），附壁掛或機架安裝點 | https://www.chemicalprocessing.com/processing-equipment/fluid-handling/product/11341389/semi-gas-systems-fluid-handling-semi-gas-systems-simplifies-gas-distribution-with-semi-automatic-valve-manifold-box-chemical-processing | 低（搜尋摘要） |
| **VMB 尺寸範圍（綜合）** | 650×420×1100 | **W 500–1050／D 275–488／H 711–1750** | 同上 | 中 |
| 安裝形式 | 750 mm SUS 開放落地架（總高 1850） | 壁掛／機架（SEMI-GAS、Exentec panel mount）或落地全高櫃（Jewellok H1750）。**「箱體＋750 mm 開放 SUS 腳架」的具體實例 ⚠ 未確認** | 同上 | 中 |
| 排氣口徑 | 未定 | Air Liquide vFlow/xFlow：**4"（100 mm）**，VMB4 50 m³/h、VMB6/8 80 m³/h；Exentec：**3"**；Jewellok 化學品 VMB：**OD 50 mm、85 m³/h** | vFlow/xFlow datasheet；Exentec；Jewellok（GlobalSpec 摘要） | 高／高／低 |
| 門 | 前門、650 mm 90° 迴轉淨空 | Exentec：door interlocks 標準；Jewellok：door sensor 選配；**單開/雙開與鉸鏈側 ⚠ 未確認** | Exentec；Jewellok | 中 |
| 洩漏收集 | — | 箱底傾斜集液＋液體感測器＋底部排液口（專利描述） | https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6026843 | 中 |
| 排液口 | — | Jewellok：PP DN20 熔接 socket | Jewellok（摘要） | 低 |
| 電源/電氣分級 | — | vFlow/xFlow：85–240 VAC，250 W，**Class 1 Div 2 UL for Electrical**；Jewellok：控制 24 V | vFlow/xFlow datasheet | 高 |
| 窗/閥中心高 1200–1500 | 1200–1500 | SEMI S8 顯示/視窗高度 **⚠ 未確認**（付費）。參考：EMO 高度帶 838–1638 mm（見 §5）；非 SEMI 部落格稱 HMI 螢幕中心常見 1550 mm | https://industrialmonitordirect.com/blogs/knowledgebase/hmi-mounting-height-standards-and-ergonomic-guidelines | 低 |

搜尋過：「valve manifold box VMB dimensions」、「VMB 半導体 バルブマニホールドボックス」、「薬液 バルブボックス 半導体 VMB 寸法」、「chemical valve box / chemical VMB / liquid VMB datasheet」。

---

## 3. LCP-01 現場控制/配電盤

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| Rittal TS 8 落地盤 | 800W×350D×1600H | TS 8018.799：**1200W×1600H×400D**，雙門，附 12" 可拆落地腳架、底板（base plates）、UL Type 12 | https://www.rittal.com/pdf-creator/variant/us-en/8018799 | 高 |
| Rittal VX25 單門 | — | 8884000：800W×1800H×400D（外形 799×1808×408），IP55 | https://uk.rs-online.com/web/p/server-cabinets/1876675 | 中 |
| Rittal VX25 不鏽鋼 | — | VX 8454000：800×1800×400，右鉸鏈 | https://www.rittal.com/lt-en/products/deep/8454000 | 低（搜尋摘要） |
| 日東工業 自立制御盤 | — | E40-716B 片扉：**700×1600×400**；E-B-N（無基台、深 350）：寬 500–700、高 700–1400 | https://jp.misumi-ec.com/vona2/maker/nitto-kogyo/ie_box/E1511000000/（403，取自搜尋摘要） | 低 |
| **800×1600×350 標準品** | 800×350×1600 | **⚠ 未確認**：Rittal、日東工業均未查到此確切標準規格；最接近為 700×1600×400（日東）、800×1800×400（Rittal） | 同上 | — |
| 頂部入線 | 頂部 | Rittal TS8018.799 供貨含 roof plate 與 base plates（底板）；入線開孔位置屬現場加工，**⚠ 未確認** | Rittal 8018799 | 中 |

搜尋過：「Rittal TS 8 800x1600x400」、「Rittal VX25 W800 H1600 D400」、「日東工業 FL 自立 制御盤 W800 H1600 D350」、「日東工業 自立形制御盤 幅800 高さ1600 奥行400」。

---

## 4. TANK-01 緩衝槽

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| 獨立緩衝槽/daytank 尺寸 | 防液堤 900×800×300H | **⚠ 未確認**（未找到獨立 daytank 型錄尺寸）。參考：ChemFlex 可配 0/1/2 個 daytank；ChemFlex 3000 CMP 槽容量 200–1000 L、「Dual 200L tanks in a cabinet」或遠端槽；ChemFlex Micro 配 40–80 L daytank | ChemFlex／CMP／Micro datasheet | 中（容量）／—（尺寸） |
| 防液堤容量 | — | 業界櫃體採 **110% 容積圍堵**（可作為 bund 容積檢核基準：堤內容積 ≥ 1.1×槽容量）。900×800×300 ≈ 216 L 幾何容積 | ChemFlex datasheet | 高（110% 原則） |
| 液位計、頂部立管 | 有 | **⚠ 未確認** | 搜尋：daytank datasheet | — |

---

## 5. SEMI S2 / S8 人因與安全高度

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| EMO 安裝高度 | — | **838–1638 mm**（33.0–64.5 in），含護蓋；最大水平伸手距離依高度 178–254 mm 至 470 mm（如 1321 mm 高 → 470 mm）；依 SEMI S8 | https://www.nkkswitches.com/pdf/FF01_EStop_Precautions.pdf | 中（廠商轉引 SEMI） |
| EMO 距離 | — | 距工作位置 ≤3.0 m（SEMI S2） | 同上 | 中 |
| EMO 高度（另一說） | — | 600–1400 mm（第三方筆記，明示未經驗證；ISO 13850 一般機械建議 600–1700） | https://kyawminthu20.github.io/Control-System-Tools/standards/semiconductor/semi | 低 |
| 按鈕操作力 | — | 按鈕 ≤22 N、EMO ≤40 N、維修面板開啟力 ≤222 N、單人搬運 ≤16 kg | 同上 | 低 |
| 顯示器/視窗/閥手柄高度 | 1200–1500 | **⚠ 未確認**（SEMI S8-0218 全文須購買：https://store-us.semi.org/products/s00800-semi-s8-safety-guideline-for-ergonomics-engineering-of-semiconductor-manufacturing-equipment）。1200–1500 落在 EMO 帶 838–1638 內，但不能據此等同視線高度標準 | — | — |
| 現行版本 | — | SEMI S8-0218 為現行版；2025 年重大修訂（Ballot 7134A）未通過 | https://www.semi.org/en/standards-watch-2025-apr/major-revision-to-S2-S8-S10 | 中 |
| 換桶/維修淨空 | 900（CDS）、650（VMB 門） | **⚠ 未確認**（SEMI S8 有維修可達性章節但數值付費） | — | — |

---

## 6. 房間與管架

| 項目 | 計畫值 | 實查值/範圍 | 來源URL | 信心度 |
|---|---|---|---|---|
| 房間 6600×4200×3400 | — | 廠房特定，無公開標準可查；**⚠ 未確認** | — | — |
| 高架地板 600×600 | 600×600 | **⚠ 未確認**（未查證；唯一旁證：Ceres 地板型氣體隔離箱「fits in 2' x 2' raised floor panel」，即 610 mm 美制） | https://www.cerestechnologies.com/en/our-products/floor-mount-gas-isolation-box | 低 |
| 管架高程/管徑（Y=2950/2550/2400/2200） | — | 廠房設計值，**⚠ 未確認**。唯一可對照者：設備排氣支管 2"–6"（§1、§2），主排氣 Ø250 合理性無文件 | — | — |

---

## 接口與開孔位置

| 設備 | 接口 | 計畫位置 | 文件狀態 | 說明/來源 |
|---|---|---|---|---|
| CDS-01 | 排氣 | 頂部 Ø180 | **口徑已查（6"/雙 6"），位置未查** | ChemFlex IC「Dual 6" connections」；頂部或背部位置 datasheet 未載（佈置圖在 PDF 圖片中無法判讀）→ ⚠ 未確認 |
| CDS-01 | 電源入線 | 未定（頂部控制盒） | ⚠ 未確認 | 僅知電源規格（24 VDC／208V 3Ph／120/208 VAC） |
| CDS-01 | UPW、CDA、PN2 | 未定 | 接頭規格已查、位置未查 | ½" Flaretek（UPW）、½" SST compression（CDA/PN2） |
| CDS-01 | 化學品出口（往 VMB） | 頂部立管 | ⚠ 未確認 | ChemFlex：1 出口標準、最多 3 出口；位置未載 |
| CDS-01 | 排液/洩漏 | — | 部分 | 110% 圍堵＋雙段洩漏偵測（位置未載） |
| VMB-01/02 | 排氣 | 未定 | **口徑已查（4"/3"/OD50），位置未查** | vFlow/xFlow 4"(100 mm)；Exentec 3"；Jewellok OD50 |
| VMB-01/02 | 電源入線 | 未定 | ⚠ 未確認 | vFlow/xFlow：2.5 mm²、3 線，85–240 VAC |
| VMB-01/02 | 化學品進/出 | 未定 | ⚠ 未確認 | 液體 VMB 無公開接口圖 |
| VMB-01/02 | 排液 | 底部 | 有文件（原理） | 底部傾斜集液＋排液口（US 6026843）；Jewellok PP DN20 |
| LCP-01 | 電纜入線 | 頂部 | 部分 | Rittal 供貨含頂板與底板，開孔現場加工；位置屬設計選擇 |
| TANK-01 | 化學品立管、液位計 | 頂部 | ⚠ 未確認 | — |

---

## 防爆分級（溶劑用設備）

| 項目 | 實查 | 來源URL | 信心度 |
|---|---|---|---|
| 化學品供應櫃電氣艙 | CDA 或 N2 吹掃（purged）電氣艙；溶劑系統選配 UV/IR 火焰偵測＋CO2 滅火 | https://aes.airliquide.com/sites/aes/files/2023-02/chemflex-datasheet.pdf | 高 |
| VMB 電氣 | Class 1 Div 2（UL）——為**氣體** VMB 資料 | vFlow/xFlow datasheet | 高 |
| 吹掃標準 | NFPA 496（Type X/Y/Z）；Type Z 可將 Div 2 降為非危險區；IEC 60079-2 為對應國際標準 | https://pepperl-fuchs.com/usa/en/34169.htm | 中 |
| VMB 用 Ex d（耐壓防爆） | **⚠ 未確認**：未找到化學品 VMB 採 Ex d 之公開實例 | 搜尋：「chemical delivery system solvent cabinet purged electrical NFPA 496 Class I Div 2」 | — |

---

## 待人類確認問題

1. **CDS-01 要複製哪個實機？** 計畫 1500W 比所有查到的雙桶櫃（1848–2200W）都窄。選項：(a) 改採 Foresight CDU 1848×914×2242；(b) ChemStar 雙桶 1981×965×2007；(c) 維持 1500W 但改為「桶在櫃外」的 ChemFlex 1000 型（1524×762×2185）。
2. **CDS-01 排氣口徑**：是否改為 6"（≈150 mm），或依 ChemFlex IC 改為雙 6"？Ø180 無實例。排氣口在頂部或背部？
3. **CDS-01 頂部控制盒與三色燈塔**：無文件支持，是否保留（教學用示意）？
4. **換桶淨空 900 mm**：需現場 EHS 或廠商安裝手冊（如 EMD CHEMGUARD GEN III Cabinet Installation 章節）確認；可否提供手冊？
5. **VMB 形式**：壁掛箱（≈600×350×800）、落地全高櫃（650×275×1750）、或「箱＋750 開放 SUS 腳架」？深度 420 是否改為 275–350 以符實例？
6. **VMB 門**：單開或雙開？鉸鏈在左或右？是否需門鎖/門開關互鎖（Exentec 標準有 door interlock）？
7. **電氣入線（knockout）位置**：CDS、VMB、LCP 各自為頂/側/底？（無公開圖面）
8. **各設備防爆分級**：處理溶劑（IPA 等）者採 N2 吹掃（NFPA 496 Type X/Z）或 Class 1 Div 2 元件？酸鹼專用設備是否無需防爆？房間本身是否劃為危險區？
9. **LCP-01 尺寸**：800×350×1600 非查到之標準品；是否改用 Rittal 800×1800×400 或日東 700×1600×400？
10. **TANK-01**：槽容量多少？防液堤 900×800×300（≈216 L）是否 ≥110% 槽容量？
11. **SEMI S8 視窗/HMI 高度**：是否有人可取得 SEMI S8-0218 全文以確認 1200–1500 mm？
12. **房間、高架地板、管架高程與主排氣 Ø250**：皆為廠房設計值，請提供依據圖面或確認為教學假設。
