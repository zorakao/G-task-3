# 開發規範與實作流程

## 1. 開發原則
- 優先維持既有回應格式與錯誤碼語意，避免前端/測試大面積破壞。
- 後台權限必須以 middleware 保護，不能只做頁面導向限制。
- 涉及訂單、庫存、購物車清理的操作必須具備原子性（transaction）。
- 任何新增行為都要補測試（成功路徑 + 失敗路徑至少各一）。

## 2. 命名規則對照表

| 範圍 | 規則 | 範例 | 備註 |
| --- | --- | --- | --- |
| DB Table / Column | `snake_case` | `order_items`, `recipient_email` | 與 SQLite schema 一致 |
| API Path | kebab/名詞複數為主 | `/api/admin/products` | 遵循現有資源導向設計 |
| JSON key（回應） | 以現有資料結構為準 | `order_no`, `total_amount`, `product_id` | 與 DB 快照欄位對齊 |
| JSON key（請求） | 既有 API camelCase 為主 | `recipientName`, `productId` | 需維持向後相容 |
| JS 變數/函式 | `camelCase` | `loadProducts`, `handleDelete` | 前後端皆同 |
| 常數 | `UPPER_SNAKE_CASE` | `TOKEN_KEY`, `SESSION_KEY` | 主要出現在前端 auth 模組 |
| Route 檔名 | 功能 + `Routes.js` | `authRoutes.js` | 與 `app.js` 掛載一致 |
| Middleware 檔名 | 職責 + `Middleware.js` | `adminMiddleware.js` | 單一責任 |

## 3. 模組系統說明
- 主要程式碼使用 `CommonJS`（`require/module.exports`）。
- `vitest.config.js` 使用 `ESM`（`import/export`），屬測試配置檔特例。
- 新增檔案時預設採 CommonJS，除非工具鏈要求 ESM。

## 4. 新增 API 的標準步驟

1. **定義需求與資源邊界**
- 決定路由前綴、HTTP method、是否需 auth/admin。

2. **實作 route handler**
- 在對應 `src/routes/*Routes.js` 新增端點。
- 參數驗證失敗回 `400 VALIDATION_ERROR`。
- 查無資源回 `404 NOT_FOUND`。
- 權限不足回 `401/403`。

3. **維持統一回應 envelope**
- 成功：`{ data: ..., error: null, message: '...' }`
- 失敗：`{ data: null, error: '...', message: '...' }`

4. **補 OpenAPI 註解**
- 使用 `@openapi` 區塊描述 path、requestBody、responses。

5. **補測試**
- 至少加：
  - 成功案例（2xx）
  - 主要失敗案例（驗證/權限/不存在）

6. **前端接線（如需）**
- `public/js/pages/*.js` 加入呼叫與錯誤提示。
- 保持 `apiFetch` 行為（401 自動導向登入）。

## 5. 新增 Middleware 的步驟

1. 在 `src/middleware/` 建檔，保持單一責任。
2. 若會中斷請求，使用一致錯誤 envelope。
3. 在 `app.js` 或特定 router 用 `router.use(...)` 掛載。
4. 明確記錄執行順序（例如 auth 必須先於 admin）。
5. 為 middleware 影響的路由補測試。

## 6. 新增 DB（資料表/欄位）步驟

1. 於 `src/database.js` 的 `initializeDatabase()` 調整 `CREATE TABLE IF NOT EXISTS`。
2. 如需預設資料，同步更新 `seed*` 流程。
3. 檢查約束：`NOT NULL`、`CHECK`、`UNIQUE`、`FK`。
4. 更新所有依賴 SQL：
- route 查詢
- transaction 語句
- 測試 fixture 假設
5. 更新 `docs/ARCHITECTURE.md` schema 與 `docs/FEATURES.md` 行為描述。

## 7. 環境變數表

| 變數 | 用途 | 必要性 | 預設值 | 使用位置 |
| --- | --- | --- | --- | --- |
| `JWT_SECRET` | JWT 簽章 key | 必要（啟動 hard check） | 無 | `server.js`, `authRoutes`, `authMiddleware`, `cartRoutes` |
| `TEST_DATABASE_PATH` | test 模式的獨立 SQLite 路徑；禁止原開發 DB | 測試選填 | `:memory:` | `src/database.js`、遷移測試；Vitest setup 固定 memory |
| `PORT` | server port | 選填 | `3001` | `server.js` |
| `BASE_URL` | ECPay 通知與返回商店的服務基底 URL | 選填 | `http://localhost:3001` | `src/services/ecpayService.js` |
| `FRONTEND_URL` | CORS allow origin | 選填 | `http://localhost:3001`（程式 fallback） | `app.js` |
| `ADMIN_EMAIL` | seed admin 帳號 | 選填 | `admin@hexschool.com` | `src/database.js` |
| `ADMIN_PASSWORD` | seed admin 密碼 | 選填 | `12345678` | `src/database.js` |
| `ECPAY_MERCHANT_ID` | 綠界商店代號 | 必要（使用 ECPay 時） | `3002607` | `src/services/ecpayService.js` |
| `ECPAY_HASH_KEY` | 綠界 hash key | 必要（使用 ECPay 時） | 範例值 | `src/services/ecpayService.js` |
| `ECPAY_HASH_IV` | 綠界 hash iv | 必要（使用 ECPay 時） | 範例值 | `src/services/ecpayService.js` |
| `ECPAY_ENV` | 綠界環境切換 | 選填 | `staging` | `src/services/ecpayService.js` |

## 8. JSDoc / OpenAPI 註解格式

本專案 API 文件依賴 route 檔的 `@openapi` 註解，請維持以下格式：

```js
/**
 * @openapi
 * /api/example:
 *   post:
 *     summary: 範例 API
 *     tags: [Example]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *     responses:
 *       200:
 *         description: 成功
 */
router.post('/example', handler);
```

撰寫要點：
- `path` 必須與實際 router 掛載後的完整路徑一致。
- `required` 與實際驗證邏輯一致，避免文件與程式不一致。
- 安全性端點要加 `security`（`bearerAuth` 或 `sessionId`）。

## 9. 計畫歸檔流程

1. 計畫檔案命名格式：YYYY-MM-DD-<feature-name>.md
2. 計畫文件結構：User Story → Spec → Tasks
3. 功能完成後：移至 docs/plans/archive/
4. 更新 docs/FEATURES.md 和 docs/CHANGELOG.md

## 10. 文件同步規則
- 調整 API 行為：同步更新 `FEATURES.md` + `ARCHITECTURE.md`。
- 調整執行流程/約束：同步更新 `DEVELOPMENT.md`。
- 測試覆蓋變更：同步更新 `TESTING.md`。
- 版本釋出或重大完成：更新 `CHANGELOG.md`。

## 11. 提交範圍與自動產出檔

- 提交程式、測試原始碼、skill、文字文件、必要的執行資源與依賴 lockfile；lockfile 僅在依賴變動時提交，不因本機安裝而順帶更新。
- 自動化測試產出的截圖一律不得加入 commit，包含成功／失敗、視覺比對實際畫面與差異圖，以及瀏覽器工具擷取的驗證截圖。統一存至被忽略的 `test-results/<測試名稱>/<YYYY-MM-DD-HHmmss>/`，ECPay 使用 `test-results/ecpay/<YYYY-MM-DD-HHmmss>/`；不得以 `git add -f` 強制提交。影片、trace、測試報告及 CSS 編譯檔也不提交。
- Git 僅提交文字測試結果與證據取得方式；截圖需分享時另存測試 artifact 或專案外部儲存，不新增指向未提交本機截圖的 Markdown 連結。完整規範見 `TESTING.md` 的「測試截圖提交規範」。
- `docs/designs/flower-life-redesign/previews/`、`runtime/` 與 `flower-life-design.pdf` 是本機設計匯出／歷史證據，已加入 `.gitignore`。相關文件連結是本機產出索引；新 clone 不會包含這些檔案，需由另存的交付 artifact 取得。不要為了補連結而強制加入 Git。
- `public/images/flowers/` 雖由工具產生，仍是前台實際載入的執行資源，需保留提交，直到有可替代的正式圖片或外部資產來源。不可用全域 `*.png` / `*.jpg` 忽略規則讓網站缺圖。
- `.env`、SQLite、`node_modules/` 與本機工具設定不納入本次提交；`.env.example` 可提交，但不得寫入私人金鑰。
- `.gitignore` 不會移除已追蹤檔。若原儲存庫已追蹤上述匯出，先用 `git ls-files` 核對，再以 `git rm --cached -- <確定的產出路徑>` 只移出索引、保留本機證據。這不會縮減既有 Git 歷史；本次不重寫歷史。
- 若截圖剛被加入暫存區，以 `git restore --staged -- <截圖路徑>` 撤銷暫存；若已在既有 commit 追蹤，依上一項移出索引並提交取消追蹤的變更。核對清單時依產出來源判斷，不以所有 PNG／JPG 為刪除或排除對象。
- 提交前檢查 `git diff --check`、`git diff --cached --stat` 與 `git diff --cached --name-status`，逐檔加入，避免 `git add .`。若工作目錄沒有 `.git`，只能整理檔案與建議範圍，不能宣稱已整理暫存區或完成 commit。


## 12. Shipping 維護

- 運費規則集中在 `src/utils/shipping.js`，前台共用同檔，勿在 Vue 或 route 複製費率與門檻。
- 建單必須以資料庫商品價格重算小計與運費，保留訂單／明細／庫存／購物車的 transaction。
- 新費率不得重新計價既有訂單；運費保存於 orders，舊資料透過啟動遷移補欄位，重複啟動不得覆寫。
- `test/` 放獨立模組與遷移測試，`tests/` 放 API／前端回歸；Vitest 預設會收錄兩者。
- 規則與輸入／回應欄位見 [Shipping 文件](./SHIPPING.md)。API 改動同步 route OpenAPI 註解，再執行 `npm run openapi`，提交產出的 `openapi.json`。


## 13. 測試流程與 API 交付

- `npm run test:unit` 與 `npm run test:integration` 分別使用專用 Vitest config；`npm test` 收錄兩者，明確 include test/ 與 tests/，不執行 e2e/。
- `tests/environment.js` 在 app 載入前設定測試環境與記憶體 SQLite。不得以 .env 的開發 DB 或私人 JWT／綠界正式金鑰測試；`src/database.js` 會拒絕 test 模式指向原 database.sqlite。
- 完整 Integration 的每個案例自行註冊會員／登入、建立商品 fixture，savepoint 在 afterEach 回滾；成功與失敗路徑都檢查訂單、明細、庫存與購物車。故障注入要覆蓋已發生部分寫入後的回滾。
- E2E 僅對已啟動 localhost:3001 執行，不設 webServer、不啟動第二個伺服器；會對該站新增真實 staging 訂單與扣庫存。原 cart 先備份、暫存並 finally 還原，避免一起付款；測試期間不要同時操作相同帳號。
- `npm run postman` 須先產生最新 OpenAPI，再產生 postman/flower-shop.postman_collection.json。Collection 產物不提交 Git，使用 `npm run postman` 重建；產生器、測試與說明文件保留提交，token/sessionId 預設留空，不提交測試截圖、trace、報告或實際憑證。
- 指令、資料副作用、瀏覽器工具與實際結果須同步記錄 TESTING.md。需要 Chromium 時使用 `npx playwright install chromium`，不要用自動啟動測試伺服器代替環境問題。
- GitHub Actions 定義於 `.github/workflows/test.yml`，只執行 Unit／Integration，不需要 `.env`、secrets 或服務。推送後以 gh 核對 headSha、兩個測試步驟與最終結論；操作與已通過紀錄見 [CI.md](./CI.md)，不可用本機通過代替遠端結果。
