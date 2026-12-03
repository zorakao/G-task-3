# AGENTS.md

## 專案概述
backend-project — Node.js + Express + SQLite（better-sqlite3）的花卉電商範例，前台以 EJS + Vue 3 呈現商品瀏覽、購物車、結帳與訂單，後台提供管理員商品與訂單管理 API。

## 常用指令
- `npm install`：安裝依賴
- `npm run start`：先編譯 Tailwind CSS，再啟動伺服器（正式或單機 demo）
- `npm run dev:server`：只啟動伺服器（不 watch CSS）
- `npm run dev:css`：Tailwind CSS watch 模式，開發前端樣式時使用
- `npm run css:build`：一次性編譯並壓縮 CSS
- `npm run openapi`：由 route 內 OpenAPI 註解生成 `openapi.json`
- `npm test`：執行 Vitest Unit + Integration（隔離 SQLite，不含 E2E）
- `npm run test:unit`：Shipping、前端邏輯、隔離／遷移、Postman 與購物車保護測試
- `npm run test:integration`：Supertest API／DB 寫入／庫存／建單回滾測試
- `npm run test:e2e`：Playwright 使用已啟動的 localhost:3001，實際完成綠界 staging 付款
- `npm run postman`：更新 OpenAPI 並產生本機使用的 Postman Collection（不提交 Git）

## 關鍵規則
- API 回應格式統一為 `{ data, error, message }`，新增端點時不可偏離此 envelope。
- JWT 為主要登入態；購物車路由採雙模式（Bearer Token 或 `X-Session-Id`），實作時不得破壞此相容流程。
- 後台 API 必須同時通過 `authMiddleware` 與 `adminMiddleware`，不可僅做前端頁面限制。
- 訂單建立流程需維持 transaction 原子性（建單、建明細、扣庫存、清購物車）。
- Unit／Integration 一律使用記憶體或獨立暫存 SQLite，不得修改原 `database.sqlite`；E2E 則使用既有站台，會新增 staging 訂單與扣庫存，原購物車先備份並於 finally 還原。
- 功能開發使用 `docs/plans/` 記錄計畫；完成後移至 `docs/plans/archive/`。
- 自動化測試產出的截圖不得加入 commit（包含成功、失敗、視覺比對及瀏覽器工具驗證截圖）。統一存放於被 Git 忽略的 `test-results/`，ECPay 使用 `test-results/ecpay/<YYYY-MM-DD-HHmmss>/`；文件只提交文字測試結果，需分享截圖時另存測試 artifact，不使用 `git add -f` 強制提交。

## Skills 使用時機
- 調整或建立前台視覺、頁面版型與互動呈現時，先參考 [`frontend-design`](./.agents/skills/frontend-design/SKILL.md) Skill，建立符合產品情境的設計方向並依其原則檢視成品。
- 要驗證購物車、結帳、綠界 staging 付款或訂單付款狀態時，使用 [`ecpay-e2e-checkout`](./.agents/skills/ecpay-e2e-checkout/SKILL.md) Skill，依其 Playwright MCP 流程執行並記錄實際使用的瀏覽器工具與結果。
- Skill 內容是流程與規範；測試文件只將有實際執行紀錄的項目標示為已驗證。

## 詳細文件
- `./docs/README.md` — 項目介紹與快速開始
- `./docs/ARCHITECTURE.md` — 架構、目錄結構、資料流
- `./docs/DEVELOPMENT.md` — 開發規範、命名規則
- `./docs/FEATURES.md` — 功能列表與完成狀態
- `./docs/TESTING.md` — 測試規範與指南
- `./docs/CHANGELOG.md` — 更新日誌

## @docs 引用
- `@docs/README.md`
- `@docs/ARCHITECTURE.md`
- `@docs/DEVELOPMENT.md`
- `@docs/FEATURES.md`
- `@docs/TESTING.md`
- `@docs/CHANGELOG.md`
