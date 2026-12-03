# 花漾生活｜花卉電商

以 Node.js、Express、SQLite、EJS 與 Vue 3 建置的花卉電商示範專案。提供商品瀏覽、購物車、配送結帳、會員訂單與管理後台，整合綠界 staging 付款，並以 Unit、Integration、E2E 與 GitHub Actions 驗證主要流程。

## 功能與技術

- 前台：商品列表／詳情、庫存與數量控制、購物車、配送與收件資訊、訂單與付款狀態。
- 後台：管理員商品管理、訂單列表與詳情。
- 認證：JWT 登入；購物車支援會員 Token 或訪客 `X-Session-Id`。
- 訂單：建單、寫入明細、扣庫存與清購物車於同一 transaction 完成。
- 付款：前往綠界 staging，返回商店後由後端 QueryTradeInfo 驗證，確認後顯示 `paid`。
- 技術：Express、better-sqlite3、EJS、Vue 3 本機 vendor、Tailwind CSS v4；測試使用 Vitest、Supertest 與 Playwright。

## 快速開始

CI 使用 Node.js 24，本機可使用相同版本以對齊已驗證環境。

```bash
npm ci
# 僅在尚無 .env 時建立，保留既有設定
test -f .env || cp .env.example .env
```

在 `.env` 設定本機專用的 `JWT_SECRET`；缺少此值時服務會結束。綠界測試保留 `ECPAY_ENV=staging` 與範例中的公開測試商店設定；`BASE_URL` 應為 `http://localhost:3001`。

```bash
npm run start
```

開啟 [本機網站](http://localhost:3001/)。預設 seed 管理員為 `admin@hexschool.com` / `12345678`；若初始化時自訂 seed 帳密，使用實際設定。

開發時可分別執行 `npm run dev:server` 與 `npm run dev:css`。完整環境設定與指令見 [技術文件](./docs/README.md)。

## 配送與運費

| 條件 | 費用（新台幣） |
| --- | --- |
| 宅配基本運費 | 120 元；商品小計滿 1,500 元免基本費 |
| 超商取貨 | 60 元，不適用滿額免基本費 |
| 偏遠地區 | 加收 200 元 |
| 當日急件 | 加收 250 元 |

偏遠與急件可疊加，滿額後仍計收。訂單總額為商品小計加運費，綠界收款金額沿用已保存的訂單總額。規則集中在 `src/utils/shipping.js`，詳見 [Shipping 模組與 API](./docs/SHIPPING.md)。

## 測試指令

| 指令 | 範圍 | 執行環境 |
| --- | --- | --- |
| `npm run test:unit` | Shipping、前端邏輯、資料隔離／遷移、Postman 與購物車保護 | 記憶體／獨立暫存 SQLite，不需啟動服務 |
| `npm run test:integration` | API、訂單與明細寫入、運費、庫存、清車與失敗回滾 | Supertest + 記憶體 SQLite |
| `npm test` | 合併執行 Unit 與 Integration | 不含 E2E |
| `npm run test:e2e` | 瀏覽器登入、配送結帳、土地銀行 WebATM 實際 staging 付款與回站驗證 | 僅使用已啟動的 `http://localhost:3001` |

Unit／Integration 不修改原 `database.sqlite`，不需要 `.env` 或綠界實際付款。

首次需要 Playwright 瀏覽器時執行：

```bash
npx playwright install chromium
```

E2E 不啟動額外伺服器。測試使用現有管理員帳號，會建立一筆本機 staging 訂單並扣庫存；原購物車先備份、暫時移出，結束時在 `finally` 還原相同商品與數量。測試期間不要在其他分頁修改同帳號購物車。

E2E 可重複執行的程式為 `e2e/ecpay-checkout.spec.js`。付款成功與回站已付款截圖存於 `test-results/ecpay/<YYYY-MM-DD-HHmmss>/`；報告、trace 與截圖不提交 Git。案例範圍、實際工具與歷史結果見 [測試指南](./docs/TESTING.md)。

## GitHub Actions 與已驗證結果

[Workflow](./.github/workflows/test.yml) 於 push、PR 或手動觸發時，使用 Ubuntu／Node.js 24，安裝 lockfile 依賴後，以兩個明確步驟執行 Unit Test 與 Integration Test。不啟動服務、不執行 E2E。

2026-12-03 已驗證的紀錄：

| 項目 | 結果 |
| --- | --- |
| GitHub Actions | commit `85d5199`，`completed / success` |
| Unit Test | 6 份測試檔、48 項通過 |
| Integration Test | 9 份測試檔、55 項通過 |
| 合併 Vitest 回歸 | 15 份測試檔、103 項通過 |
| 另行執行的 E2E | 訂單 `ORD-20261203-80F29`，商品 750＋運費 510＝1,260 元，回站及重新載入皆為 `paid` |

[查看已通過的 Actions run](https://github.com/zorakao/G-task-3/actions/runs/47117130460) · [所有 Actions](https://github.com/zorakao/G-task-3/actions) · [CI 與 gh 查閱方式](./docs/CI.md)

上述成功紀錄對應指定提交與日期；後續提交的狀態以各次 Actions 結果為準。

## OpenAPI 與 Postman

```bash
npm run openapi
npm run postman
```

- `npm run openapi` 更新可提交的 `openapi.json`。
- `npm run postman` 先執行 OpenAPI 產生器，再輸出本機 `postman/flower-shop.postman_collection.json`，供匯入 Postman。
- Collection 使用 `{{baseUrl}}`（預設 `http://localhost:3001`）、`token` 與 `sessionId`；登入成功自動保存 JWT，需要登入的 API 自動帶入認證。
- Postman 自動產物不提交 Git；產生器、測試與 [使用說明](./postman/README.md) 保留提交。

## 設計與實作

前台以 Pencil 設計稿落實於既有 EJS／Vue 網站。`frontend-design` Skill 提供視覺方向與檢視原則；`ecpay-e2e-checkout` Skill 定義可重複的購買與付款流程，並說明 Playwright MCP 與 Test CLI 的實際工具紀錄方式。

- [frontend-design Skill](./.agents/skills/frontend-design/SKILL.md)
- [ecpay-e2e-checkout Skill](./.agents/skills/ecpay-e2e-checkout/SKILL.md)
- [設計交付、頁面對照與狀態說明](./docs/designs/flower-life-redesign/README.md)

設計 PDF、PNG 預覽、測試截圖與錄影均屬本機或另存的交付 artifact，不納入 Git。設計索引中的圖片連結僅供已取得匯出檔案的環境使用；網站實際載入的 `public/images/flowers/` 資源則保留於儲存庫。

## 專案文件

- [文件總覽與開發指令](./docs/README.md)
- [系統架構](./docs/ARCHITECTURE.md)
- [開發與提交規範](./docs/DEVELOPMENT.md)
- [功能列表](./docs/FEATURES.md)
- [Shipping 配送模組](./docs/SHIPPING.md)
- [測試指南與驗證紀錄](./docs/TESTING.md)
- [GitHub Actions](./docs/CI.md)
- [更新日誌](./docs/CHANGELOG.md)
