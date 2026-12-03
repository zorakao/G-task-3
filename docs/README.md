# 專案文件總覽

本專案是花卉電商示範系統，提供：
- 前台：商品列表、商品詳情、購物車、結帳、會員訂單
- 後台：商品管理、訂單管理
- Shipping：宅配／超商取貨、滿額免基本運費、偏遠與急件附加費（[規格](./SHIPPING.md)）
- API：RESTful JSON（統一回應 envelope）
- CI：GitHub Actions 在 push／PR 時自動執行 Unit 與 Integration，不啟動服務或執行 E2E（[說明](./CI.md)）

## 最近驗證紀錄（2026-12-03）

| 項目 | 已驗證結果 | 證據 |
| --- | --- | --- |
| GitHub Actions | commit `85d5199`，completed／success | [run 47117130460](https://github.com/zorakao/G-task-3/actions/runs/47117130460) |
| Unit Test | 6份測試檔、48項通過 | [測試紀錄](./TESTING.md) |
| Integration Test | 9份測試檔、55項通過，隔離 SQLite | [測試紀錄](./TESTING.md) |
| E2E | 既有3001站台完成土地銀行 WebATM；訂單 `ORD-20261203-80F29`，NT$1,260，paid | [付款與回站紀錄](./TESTING.md) |

CI 僅包含 Unit／Integration；E2E 為另行實跑的紀錄。測試截圖、報告與 Postman Collection 為本機產出，不納入 Git。

## 技術棧

| 類別 | 技術 | 說明 |
| --- | --- | --- |
| Runtime | Node.js 24（CI） | 與 better-sqlite3 engines 相容；本機驗證使用 v24.13.0 |
| Web Framework | Express 4 | API 與頁面路由 |
| Template | EJS | 伺服器端頁面模板 |
| Frontend Runtime | Vue 3（本機 vendor） | `public/vendor/vue.global.prod.js` 提供頁面互動 |
| Database | SQLite + better-sqlite3 | 單機資料庫與同步查詢 |
| Auth | JWT (jsonwebtoken) + Session Header | API 驗證與購物車雙模式 |
| Password Hash | bcrypt | 密碼雜湊 |
| CSS | Tailwind CSS v4 | 設計 token 與 utility class |
| Testing | Vitest + Supertest + Playwright | 單元、隔離 API／DB 整合與既有站台 E2E |
| API Doc | swagger-jsdoc | 由 route 註解產生 OpenAPI |
| API Collection | openapi-to-postmanv2 | 由 OpenAPI 產生本機 Postman Collection |

## 快速開始

### 1) 安裝與環境變數
```bash
npm install
cp .env.example .env
```

> 必填：`JWT_SECRET`。未設定時 `node server.js` 會直接終止。

### 2) 啟動（開發模式，兩個終端）
```bash
# Terminal A
npm run dev:server
```

```bash
# Terminal B
npm run dev:css
```

### 3) 測試
```bash
npm run test:unit
npm run test:integration
# 或合併執行：npm test
```

以上 Vitest 指令不需啟動服務或建立 `.env`，使用記憶體／獨立暫存 SQLite，不修改原 `database.sqlite`。

E2E 使用已啟動的 `http://localhost:3001`，不另開伺服器：

```bash
npx playwright install chromium # 首次需要瀏覽器時執行
npm run test:e2e
```

E2E 會實際新增 staging 訂單與扣庫存；原購物車先備份並於 finally 還原，測試期間不要同時修改相同帳號購物車。

### 4) 產生 OpenAPI
```bash
npm run openapi
npm run postman
```

`openapi.json` 保留提交；`postman/flower-shop.postman_collection.json` 由指令重建、僅供本機匯入，不提交 Git。產生器、測試與 [Postman 使用說明](../postman/README.md) 保留提交。

## 常用指令表

| 指令 | 何時使用 | 主要輸出 |
| --- | --- | --- |
| `npm run start` | 本機完整啟動（含 CSS build） | 啟動 3001 server |
| `npm run dev:server` | 後端 API/路由開發 | API 與 EJS 頁面服務 |
| `npm run dev:css` | 調整樣式 | 持續更新 `public/css/output.css` |
| `npm run css:build` | 佈署前或驗證樣式編譯 | 壓縮後 CSS |
| `npm run openapi` | 更新 API 文件輸出 | `openapi.json` |
| `npm test` | 驗證回歸行為 | API 整合、前端行為與 Shipping 單元／遷移測試 |
| `npm run test:unit` | 單元／前台邏輯／Postman 與遷移驗證 | 隔離測試，不修改開發 DB |
| `npm run test:integration` | API、建單、寫入、庫存與回滾驗證 | Supertest + 記憶體 SQLite |
| `npm run test:e2e` | 實際瀏覽器付款與回站驗證 | 使用已啟動3001；成功截圖不提交 |
| `npm run postman` | 更新 API 及 Postman 交付 | openapi.json（提交）＋本機 Postman Collection（不提交） |

## 文件索引

| 文件 | 建議閱讀時機 | 核心內容 |
| --- | --- | --- |
| `docs/ARCHITECTURE.md` | 新成員 onboarding、調整系統流程前 | 目錄用途、路由總覽、資料流、DB schema |
| `docs/DEVELOPMENT.md` | 新增 API/DB/middleware 前 | 命名規範、模組系統、實作步驟、env 規範 |
| `docs/FEATURES.md` | 規劃功能、對齊規格、除錯行為差異 | 功能行為、參數、錯誤碼、狀態 |
| `docs/SHIPPING.md` | 調整運費、串接建單前 | 配送規則、模組介面、API 欄位與遷移 |
| `postman/README.md` | 匯入 Collection、API 手動驗證前 | 變數、JWT、Session 與產生流程 |
| `docs/TESTING.md` | 新增或修正測試 | 測試順序、依賴、helper、範例 |
| `docs/CI.md` | 修改或查看 GitHub Actions | push／PR 觸發、Node24、Unit／Integration 與遠端結果判定 |
| `docs/CHANGELOG.md` | 發版或追蹤變更 | 版本紀錄與功能增量 |
| `docs/plans/` | 開始新開發項目前 | 計畫文件撰寫與追蹤 |
| `docs/plans/archive/` | 功能完成後 | 歸檔已完成計畫 |

## 六角學院 AI 開發進化營第二場作業

| 文件／素材 | 說明 |
| --- | --- |
| [GitHub 專案首頁](../README.md) | 專案摘要、設計與實作成果、重要連結 |
| [前台設計交付](./designs/flower-life-redesign/README.md) | Design Skill、Pencil MCP、桌面／手機設計、切版與金流交接 |
| 設計 PDF（本機產出） | `docs/designs/flower-life-redesign/flower-life-design.pdf`，另存交付 artifact，不納入 Git |
| [frontend-design Skill](../.agents/skills/frontend-design/SKILL.md) | 前端視覺設計與自我檢視指引 |
| [ecpay-e2e-checkout Skill](../.agents/skills/ecpay-e2e-checkout/SKILL.md) | 結帳／綠界流程、Playwright MCP 與可執行的 Test CLI 說明；紀錄須標示實際工具 |
| [測試規範與最新驗證紀錄](./TESTING.md) | API 測試規範、歷史紀錄與實際瀏覽器驗證工具說明 |

桌面、手機截圖與關鍵狀態板請見[設計交付中的頁面對照及關鍵狀態](./designs/flower-life-redesign/README.md#頁面對照)。

## 相關入口
- 程式進入點：`server.js`、`app.js`
- DB 初始化：`src/database.js`
- API 路由：`src/routes/*.js`
- 前端互動：`public/js/**/*.js`
- 測試：`tests/*.test.js` 與 `test/*.test.js`
- 瀏覽器 E2E：`e2e/ecpay-checkout.spec.js`、`playwright.config.js`
- CI：`.github/workflows/test.yml`
- Postman 產生器：`scripts/generate-postman.js`
