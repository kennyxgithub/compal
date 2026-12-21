# Compal 醫療相關公開資訊

[開啟公開資訊網站](https://kennyxgithub.github.io/compal/public/)

醫療相關公開資訊集中於 `public/`，內容涵蓋院所服務、醫療編碼、醫材藥事、公開指標、公開招標、公開財報、無障礙網頁及新聞媒體。網站直接提供各資料集的來源、日期、查詢、篩選及 CSV 匯出。

## 資料及附件

- `public/sections/` 儲存各分類與資料集清單。`public/datasets.json` 為可供程式讀取的完整目錄。
- `public/data/` 依資料集識別碼儲存 gzip JSON 分段。查詢及匯出在瀏覽器內執行。
- `public/downloads/` 保存公開原始附件及其 SHA-256。大型文字原檔採 gzip 無損壓縮，網站於下載時還原原始內容。`public/downloads/index.json` 記載存放位置、原檔大小及校驗值。
- 個別資料以各頁顯示的資料日期及官方來源為準。原始來源的授權及用途說明隨資料集保存。

## 每日維護

每日依台北日期確認各資料集的官方版本、新增期別、更正與撤回，核對原檔雜湊以及欄位和資料筆數，再更新相關資料分段、分類目錄、來源連結及附件索引。既有有效資料在候選版本驗證完成後再切換。

`public/update-status.json` 記載最近一次核對日期、實際資料版本與待重試的來源。

可用 Python 3 執行檢查及更新工具。

```sh
python tools/public_site.py validate --deep
python tools/public_site.py replace-rows DATASET_ID rows.jsonl --expected 123 --date YYYY-MM-DD
python tools/public_site.py inventory
```

`rows.jsonl` 每列為一個以資料集現行欄位順序儲存的 JSON 陣列。資料集及來源的更新確認後，提交至 `main` 即可觸發 GitHub Pages 重新發布。
