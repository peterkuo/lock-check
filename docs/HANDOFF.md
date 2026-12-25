# lock-check 專案交接

## 目標與使用情境

- **產品名稱**：出門咔噠板 / Lock Check（`v001 · Beta`）
- **核心價值**：玄關實體機械撥動開關板，預設 5 個工業風撥動開關（瓦斯爐、冷氣、大門反鎖、窗戶、鑰匙錢包，可自訂 1～6 個名稱與圖示）。出門前逐一撥上發出清脆合成「咔噠」聲，開關轉安心綠並烙下精確等寬時間戳（`HH:MM:SS`），半路打開確認秒治強迫症。支援隔日清晨自動復歸（預設 `04:00`）與兩段式一鍵全復位＋復原。
- **主要裝置**：偏行動裝置單手直握（全裝置支援桌面與平板）。

## 檔案分工、資料保存、版本與快取機制

- `index.html` / `style.css` / `app.js`：工業拉絲金屬面板、實體撥動開關（僅撥桿可切換，文字自由選取）、Web Audio 咔噠聲合成、隔日清晨自動復歸、兩段式全復位＋復原、自訂開關編輯區、R053 分享與 18 語系動態切換。
- `locales.js`：18 語系完整介面翻譯與預設 5 個開關名稱。
- `version.js`：`const RELEASE = 'v001';`（頁首以 `IS_BETA = true` 顯示純文字 `v001 · Beta by TaiOne`）。
- `site.js` / `sw.js` / `download.js` / `versions.js`：沿用 `webapp-kit` 雙軌快取（瀏覽器自動查版、安裝版手動更新且有已勾選開關時不自動重載）、固定離線單檔下載、按需歷史版本、正式站 GoatCounter 統計。
- **資料保存**：僅存於本機 `localStorage`（`lock-check.language` 與 `lock-check.state`，含 `schemaVersion: 1`），絕不上傳；僅使用 `getItem` / `setItem` / `removeItem`，相容 `history.mjs` 儲存隔離。
- **圖示**：`tools/icons.mjs` 以純 Node PNG 編碼器繪製深苔綠金屬板雙撥動開關圖示（`180/192/512`）。

## 預覽編號與 GitHub／Pages 狀態

- **本輪版本**：`v001 · Beta`（首版）。
- **本機 Git**：獨立儲存庫（`main`）。
- **GitHub 遠端與 Pages**：待核實 `gh-throttle.mjs` 冷卻狀態後建立 `peterkuo/lock-check` 公開儲存庫、推送 `main`、啟用 GitHub Pages（`https://peterkuo.github.io/lock-check/`）並透過 `directory-queue` 投遞箱同步公開目錄。

## 本機預覽、測試與發布指令

```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node ../webapp-kit/tools/stability-lint.mjs lock-check
node ../webapp-kit/tools/stability-smoke.mjs lock-check
```

## 授權、統計與外部白名單

- **授權**：MIT License（`© 2026 TaiOne`），零外部執行期 CDN，零外部音檔／圖片。
- **統計**：僅正式站 `https://peterkuo.github.io/lock-check/` 線上可見時以 GoatCounter 記錄固定路徑瀏覽數。
- **外部白名單**：僅精確放行 `https://peterkuo.github.io/webApps/`（R042）與 `https://peterkuo.github.io/webApps/feedback/?...`（意見許願箱）。

## 已測項目與結果、待實機確認項目

- **`node --test tools/verify.mjs`**：PASS（20/20，涵蓋 18 語系完整翻譯、離線單檔一致性與 MIT 授權、`sw.js` 雙軌快取、GoatCounter 隔離、歷史版本封存隔離、預覽放行清單、孤兒控件檢查、預設 5 項開關與無背景音訊循環）。
- **`node ../webapp-kit/tools/stability-lint.mjs lock-check`**：PASS（0 error, 0 warn）。
- **`node ../webapp-kit/tools/knowledge-check.mjs lock-check`**：PASS（0 error, 0 warn）。
- **`node ../webapp-kit/tools/stability-smoke.mjs lock-check`**：PASS（5/5 gates）。
- **核心互動無頭瀏覽器驗證（Edge CDP）**：PASS（預設 5 項→撥動 3 項顯示 `HH:MM:SS` 與 `3 / 5` 且撥桿座標與復位鍵零位移→全開 `5 / 5` 安心綠狀態→重載持久化還原→兩段式「全部復位」＋「復原」還原時間戳→「？」新增並改名第 6 項自訂開關→跨日清晨自動復歸模擬→桌面 `1280×800` 與手機 `390×844` 及 `de` / `ar` RTL 零水平溢位→`file://offline.html` 實開互動正常→0 `console.error` / 0 `pageerror`）。
- **視覺截圖人工複核**：修正第一輪撥桿文字重疊問題（將 `.sw-lever` 設 `z-index: 2` 並在空出槽面顯示對應清晰 `ON` / `OFF`），並增加底部留白與螺絲間距後複檢通過。
- **實機待測**：iPhone Safari 靜音鍵開關對 Web Audio 咔噠聲的實際表現、主畫面安裝圖示與頂端安全區、Android Chrome 震動手感（`navigator.vibrate`）與隔日清晨自動復歸實機體驗。

## 下一步

- 依 `gh-throttle.mjs` 冷卻結束時間完成建倉推送、啟用 Pages、線上驗收與公開目錄投遞箱排隊。
- 後續若要由 `Beta` 轉正式版，須通過 5 角色黑盒假人驗貨（Persona QA）並將 `IS_BETA` 設為 `false`。
