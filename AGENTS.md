# lock-check 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（出門咔噠板 / Lock Check）。開工前先讀 `../webapp-kit/AGENTS.md`、`../webapp-kit/docs/TASTE.md` 及相關規範章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案使用繁體中文（台灣）溝通，公開網頁與 README 原文為英文。

- 接手閱讀順序：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md`（嚴禁擅改第一層願景、憲法與真人原話）→ `docs/RIGHTS.md` → Git 狀態。預設嚴格隔離不讀其他專案。
- 動手寫入前先取得 `lock-check` 專案鎖（`../webapp-kit/tools/lock.mjs`）。
- 收尾口令「收尾」依共用庫標準 SOP 更新 `docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、盤點未提交變更並釋放鎖。

## 本專案特有規格與例外

- **產品代號與路徑**：本機資料夾、GitHub Repo（`peterkuo/lock-check`）與 Pages 路徑（`/lock-check/`）一致。
- **Beta 標記**：`version.js` 維持嚴格格式 `const RELEASE = 'v001';` 以相容 `sw.js` / `verify.mjs` / `history.mjs`，頁首低調顯示純文字 `v001 · Beta by TaiOne`（`IS_BETA = true` 於 `app.js`）。日後經 Persona QA 畢業轉正時，將 `IS_BETA` 改為 `false` 並升版。
- **防誤觸設計**：主畫面每列開關僅右側金屬撥桿（`role="switch"`）可切換狀態；左側名稱與等寬時間戳保留原生自由選字複製，並防止走到半路確認時誤觸關掉。
- **零背景無聲音訊**：機械「咔噠」聲僅在使用者主動點擊開關／試聽時透過 Web Audio 即時合成（~40ms），切入背景立即 `suspend()`，絕不使用靜音循環防休眠。
- **R053 分享歸類**：純個人日常玄關工具，分享按鈕置於 **「？」說明頁頂端**，主頁不放分享按鈕。
- **外部連結白名單**：僅精確放行 R042 `https://peterkuo.github.io/webApps/` 與意見許願箱 `https://peterkuo.github.io/webApps/feedback/?...` 兩個原生 `target="_blank" rel="noopener noreferrer"` 連結，`offline.html` 保留兩者供主動點擊使用。
- **儲存隔離相容**：`app.js` 只使用 `localStorage.getItem` / `setItem` / `removeItem`，確保 `tools/history.mjs` 歷史單檔隔離轉換正常通過。
