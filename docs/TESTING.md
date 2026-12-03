# 測試規範與指南

## 1. 測試目標與策略

測試分為三層，指令不混用資料來源：

| 指令 | 範圍 | 資料庫與站台 |
| --- | --- | --- |
| `npm run test:unit` | Shipping 純函式、前台行為、資料隔離／遷移與 Postman 驗證 | 記憶體／獨立暫存 SQLite，不需啟動網站 |
| `npm run test:integration` | Vitest + Supertest：真實 app、路由、middleware、訂單／資料庫／庫存與失敗回滾 | 自動使用 `:memory:`，不使用原 database.sqlite |
| `npm run test:e2e` | Playwright 瀏覽器：登入、配送結帳、土地銀行 WebATM 實際 staging 付款、回站已付款與 paid | 只使用已啟動的 http://localhost:3001；會建立訂單並扣庫存 |
| `npm run postman` | 執行既有 OpenAPI 產生器，再轉換 Collection | 不呼叫 API、不登入、不付款 |
| `npm test` | Unit + Integration 全部 Vitest 回歸 | 隔離 SQLite；不收錄 e2e/ |

首次安裝：`npm install`，若尚無 Playwright Chromium，執行 `npx playwright install chromium`。
E2E 沒有 webServer 設定；既有服務未啟動時直接失敗，不另外啟動伺服器。

## 2. 測試檔案表

| 檔案 | 主要覆蓋 | 關鍵驗證 |
| --- | --- | --- |
| `test/cartFixture.test.js` | E2E 購物車保護 | 暫存／還原原商品數量、部分失敗還原與錯誤回報 |
| `test/databaseIsolation.test.js` | 測試資料庫保護 | 測試模式拒絕開啟專案原 database.sqlite |
| `tests/checkout.integration.test.js` | 完整購買流程與 DB 寫入 | 每案例獨立會員／商品／cart，savepoint 清除；晚期失敗回滾全部資料 |
| `tests/frontstore.test.js` | 前端邏輯 | 登入錯誤、返回路徑、付款驗證、運費預估與配送送出 |
| `tests/postman.test.js` | Collection 產生 | URL、認證、變數、全端點與穩定輸出 |
| `e2e/ecpay-checkout.spec.js` | 已啟動站台實際付款 | WebATM 土地銀行、回站 paid、庫存／清車與成功截圖 |
| `test/shipping.test.js` | Shipping 純函式 | 宅配、超商、1499／1500 邊界、附加費疊加、滿額加費與非法輸入 |
| `test/shippingMigration.test.js` | SQLite 相容遷移 | 舊單總額與狀態不變、重啟不覆寫運費 |
| `tests/shippingOrders.test.js` | 含運費建單 | 後端計價、讀取持久化、ECPay 金額、非法條件無副作用與整筆回滾 |
| `tests/auth.test.js` | 註冊/登入/profile | email 重複、錯密碼、token profile |
| `tests/products.test.js` | 商品列表/詳情 | 分頁、查無商品 404 |
| `tests/productDisplayOrder.test.js` | 前後台設計稿排序 | 商品刪除後還原、跨頁順序、新商品與同時間建立的穩定排序；fixture 以 savepoint 回滾 |
| `tests/cart.test.js` | 購物車 guest + auth | dual-mode、數量更新、刪除 |
| `tests/orders.test.js` | 建單/查單/ECPay 流程 | 建單成功、空購物車失敗、checkout-data、主動查詢 verify |
| `tests/adminProducts.test.js` | 後台商品 CRUD | admin 權限、一般使用者拒絕 |
| `tests/adminOrders.test.js` | 後台訂單查詢 | status 篩選、詳情、權限 |
| `tests/setup.js` | 共用 helper | admin token、動態註冊測試帳號 |

單獨執行 Shipping 純函式：`npx vitest run test/shipping.test.js`。完整測試 `npm test` 同時收錄 `test/` 與 `tests/`；Shipping 計價不需 DB 或網路。完整配送規則見 [SHIPPING.md](./SHIPPING.md)。

`test:unit` 與 `test:integration` 現已分開；先前同名指令跑全部測試的結果保留在歷史紀錄。

## 3. 測試隔離與資料生命週期

- `tests/environment.js` 在任何 app 匯入前設定 `NODE_ENV=test`、`TEST_DATABASE_PATH=:memory:`，並使用測試 JWT、seed 帳密與公開 staging 金鑰，避免讀用本機私人設定。
- `src/database.js` 在 test 模式預設記憶體 SQLite；若指定 TEST_DATABASE_PATH 指向原專案 database.sqlite（含同一檔案的 symlink／hard link），會在開啟 SQLite 前拒絕。
- 遷移測試只用 mkdtemp 建立的 `legacy-test.sqlite`，finally 清除資料夾。一般 Vitest 記憶體資料庫隨測試程序結束釋放，不產生本機資料檔。
- 新完整 Integration 案例在 beforeEach 建立 savepoint、測試商品，每個案例透過註冊／登入 API 建立會員；afterEach 回滾並釋放，包含成功與失敗案例的會員、cart、訂單、明細、庫存及故障 trigger。
- 既有 API suite 仍保留其套件內流程依賴，但不再共用開發 SQLite；`fileParallelism: false` 保持序列執行。不要把檔案排序當作測試的必要前提。
- Integration 的綠界驗證使用既有 fetch mock；真實付款只由獨立 E2E 執行。

### Integration 覆蓋

實際 HTTP 登入／註冊、取得商品、加入 cart、建配送訂單，檢查狀態碼與 `{data,error,message}`、orders 完整收件與配送欄位、兩筆 order_items 的品名價格數量快照、運費510／總額2990、庫存7→5及4→3、cart清空、ECPay TotalAmount。另驗證配送非法、缺地址、庫存不足時資料不變；在第二筆明細與最後清車注入故障，確認 orders、items、stock、cart 完整回滾。

### E2E 執行與證據

- 直接登入既有站台的 `admin@hexschool.com` / `12345678`，不啟動服務、不切換到其他 port、不用 legacy /pay 或 DB 改狀態。
- 管理員原有 cart 會先寫入當次 cart-backup.json，經 API 暫時移出，並在 finally 還原相同商品與數量（cart line id 可能重建）。只結帳本次新商品；成功後保留 paid 訂單，新增一筆本機 staging 訂單並扣一件庫存。測試期間不要在其他分頁更動同帳號購物車。
- 若前置清車中途失敗，已移出的品項會先還原；若還原 API 失敗，測試報錯並保留 cart-backup.json 供恢復，不默默忽略。失敗付款或已建單不自動重跑，先檢查當次結果。
- 選超商取貨並勾偏遠與急件，預期運費510；browser 前往綠界、WebATM、土地銀行、關閉提示、mock Save、付款成功、返回商店，再查 API 確認 paid 並重新載入頁面。
- 只允許 ECPay staging；測試攔截正式付款網域。retries=0，避免付款流程失敗後自動重複建單。
- 當次截圖存在 `test-results/ecpay/<Asia-Tokyo-YYYY-MM-DD-HHmmss>/`：`01-cashier.jpg`、`02-mock-webatm.jpg`、`02b-payment-success.jpg`、`03-paid-order.jpg`，result.json 只保存訂單與金額，不含 token。
- Playwright 報告位於 playwright-report，失敗截圖與 trace 位於 test-results/playwright；全部不提交 Git。若操作平台 sandbox 阻擋 Chromium 啟動，需使用允許瀏覽器程序的執行環境；不要為此另開測試伺服器。

### Postman

`npm run postman` 產生 `openapi.json` 與 `postman/flower-shop.postman_collection.json`。Collection 為本機產出、不提交 Git，使用 `{{baseUrl}}`、空白 token/sessionId，登入成功自動保存 JWT，購物車支援 token 或 session。操作說明見 [Postman README](../postman/README.md)。

## 4. 輔助函式說明（`tests/setup.js`）

### `getAdminToken()`
- 透過 seed 帳號 `admin@hexschool.com / 12345678` 呼叫 `/api/auth/login`
- 回傳 JWT token
- 用途：後台 API 測試授權

### `registerUser(overrides = {})`
- 動態產生不重複 email 註冊一般使用者
- 回傳 `{ token, user }`
- 用途：需要獨立 user context 的測試（cart/order/admin deny）

## 5. 新增測試步驟

1. 明確定義「前置狀態」
- 例：下單測試需先有 product + cart item。

2. 使用 helper 建立身份
- admin 用 `getAdminToken()`。
- user 用 `registerUser()`。

3. 撰寫成功案例
- 驗 `status`、`data/error/message`、必要資料欄位。

4. 撰寫失敗案例
- 至少包含一種：驗證錯誤 / 權限錯誤 / 查無資源。

5. 避免硬編碼易衝突資料
- email 使用動態字串。
- 非必要不依賴固定商品 id。

## 6. 新測試範例

```js
const { app, request, registerUser } = require('./setup');

describe('Example API', () => {
  let token;

  beforeAll(async () => {
    ({ token } = await registerUser());
  });

  it('should do something', async () => {
    const res = await request(app)
      .get('/api/some-protected-endpoint')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('error', null);
    expect(res.body).toHaveProperty('data');
  });

  it('should reject unauthenticated request', async () => {
    const res = await request(app).get('/api/some-protected-endpoint');

    expect(res.status).toBe(401);
    expect(res.body.error).toBeTruthy();
  });
});
```

## 7. 常見陷阱

- **陷阱 1：測試資料互相污染**
  - 原因：共用 SQLite 檔案、非每檔 reset DB。
  - 解法：每個測試自行建立前置資料，不依賴上一測試結果。

- **陷阱 2：重複 email 導致 register 失敗**
  - 解法：一律使用 `registerUser()` 或動態 email。

- **陷阱 3：購物車模式混淆（token vs session）**
  - 解法：測試時明確指定 header，避免同時帶錯誤 Authorization。

- **陷阱 4：商品刪除被 pending 訂單阻擋**
  - 解法：若要測刪除成功，確保測試商品未被 pending 訂單引用。

- **陷阱 5：狀態機測試未覆蓋二次付款**
  - 解法：新增 `INVALID_STATUS` 案例，確認非 pending 不能再次 pay。

## 8. 執行與輸出

### 測試截圖提交規範

- 自動化測試產出的截圖一律不得加入 commit，包含成功／失敗畫面、視覺比對的實際畫面與差異圖，以及 Playwright、CUA、Pencil Browser 等工具操作網站時擷取的驗證截圖。
- 截圖統一存 `test-results/<測試名稱>/<YYYY-MM-DD-HHmmss>/`；ECPay 使用 `test-results/ecpay/<YYYY-MM-DD-HHmmss>/`。該目錄已由 `.gitignore` 排除；不得改存至受追蹤目錄或使用 `git add -f` 強制提交。
- 需要分享時使用測試 artifact 或專案外部儲存。Git 只提交文字測試紀錄，包含日期、實際工具、結果與證據取得方式；不要新增指向未提交本機截圖的 Markdown 連結。沒有存檔就明確註記未存檔。
- 已追蹤的測試截圖不會因 `.gitignore` 自動取消追蹤。提交前須核對暫存清單，移出新加入的截圖；既有追蹤檔依 `DEVELOPMENT.md` 移出索引。
- 設計稿匯出與網站商品／主視覺素材另依其用途處理，不因副檔名相同就認定為測試截圖。

### 最新驗證紀錄（2026-12-03）：GitHub Actions 本機與遠端驗證

#### Workflow YAML

- 新增 `.github/workflows/test.yml`：push、pull_request、workflow_dispatch 觸發，Ubuntu／Node24，npm ci --include=dev 後分開 Unit Test、Integration Test 兩步。不啟動前後端服務、不執行 E2E，也不上傳產物。
- js-yaml 解析與 actionlint v1.7.12 檢查通過；官方 actions 固定已確認 v6 的 commit SHA，權限 contents:read。

#### Unit Test

- 在乾淨 git archive 副本 `/tmp/g-task-3-ci-validation-68jug021`、Node v24.13.0／macOS，先依 lockfile 完成 npm ci --include=dev，再以 workflow 相同環境與指令執行 `npm run test:unit`：6份測試檔、48項全部通過。

#### Integration Test

- 接續執行 `npm run test:integration`：9份測試檔、55項全部通過。使用 memory SQLite，不啟動網站；原專案 database.sqlite 與 WAL 的 SHA-256 在驗證前後完全相同。

#### GitHub Actions 狀態

- 使用者手動推送並完成 gh 登入後，已透過 `gh run list`、`gh run view --json` 與 `gh run view --log` 確認遠端 main 與 head_sha 均為 `85d5199afb04a9493a28efa6f2581f857f6dbd36`。
- [GitHub Actions run 47117130460](https://github.com/zorakao/G-task-3/actions/runs/47117130460)：status=completed、conclusion=success；Ubuntu／Node24 job 的安裝、Unit Test、Integration Test 步驟均成功。
- 遠端日誌核對 Unit 6份／48項、Integration 9份／55項全通過；完成時間為2026-12-03 22:34:56（Asia/Tokyo）。未執行 E2E 或啟動服務。判定方式見 [CI.md](./CI.md)。

### 2026-12-03：完整測試流程

#### Unit Test

- 實際執行 `npm run test:unit`：6 份檔案、48 項通過，包含原前端15、Shipping24、遷移1、DB保護1、Postman4、購物車備份還原3。另執行預設 `npm test`，15份檔案、Unit + Integration 合計103項全通過。

#### Integration Test

- 實際執行 `npm run test:integration`：9 份檔案、55 項通過；完整 checkout 流程7項涵蓋登入、商品、cart、配送建單、寫入、明細、運費／總額、扣庫存與清車，以及輸入／庫存／交易中途故障。
- Unit／Integration 在本專案直接執行，不再複製專案；環境固定 memory SQLite。執行前後 SHA-256 比對原 `database.sqlite` 與 WAL 內容完全相同。這項「不修改原 DB」保證屬於 Vitest，與下述使用真站台的 E2E 副作用分開。

#### E2E Test

- 實際工具為 `npm run test:e2e` 的 Playwright Test CLI／Chromium，沒有另開伺服器，直接使用已啟動的 `http://localhost:3001`。此紀錄不是 Playwright MCP 執行結果。
- 1項完整流程通過，成功執行約18秒；訂單 `ORD-20261203-80F29`，id `6e05fef6-7f7f-42b4-888e-30379842f3ff`，紫色鬱金香1件，小計750＋超商60＋偏遠200＋急件250＝1260。
- WebATM 選台灣土地銀行、關閉提醒、mock RC=0／MSG=交易成功／CurAmt=1260，Save 後確認綠界付款成功，再按返回商店。回站 UI 顯示已付款，API status=paid；移除 query 重新載入仍為 paid，庫存減1、測試 cart 清空。
- 原管理員 cart 有向日葵2件，先備份暫存，finally 已還原同商品與數量，沒有一起付款。cart line id 因重新加入可能改變。
- 成功證據位於 `test-results/ecpay/2026-12-03-202234/`：01-cashier.jpg、02-mock-webatm.jpg、02b-payment-success.jpg、03-paid-order.jpg；cart-backup.json 與不含 token 的 result.json 同目錄。均已驗證由 Git 忽略，沒有新增文件圖片連結。
- 初次 Chromium 啟動受 macOS 沙箱 MachPort 限制，最後使用允許瀏覽器程序的執行權限完成；另修正登入／建單立即轉頁造成 response body 無法讀取的競態，改從登入態與後續實際 API 讀結果。原 cart 非空的前置檢查曾停止流程，之後加入備份還原機制。這些未完成嘗試沒有建單付款，僅最後成功執行產生上述訂單。

#### Postman Collection

- 實際執行 `npm run postman` 通過；既有 OpenAPI generator 重新產生最新 openapi.json，轉換為 Collection v2.1，共21個請求，JSON可解析。
- Collection 包含 baseUrl=http://localhost:3001、空 token/sessionId，登入成功保存 JWT，會員／後台使用 Bearer，cart 使用 token／session 雙模式。測試驗證全端點覆蓋、登入 script、變數與輸出穩定，Collection 由指令重建、不納入 Git。

### 2026-12-03：Shipping（測試隔離改版前）

- **指定指令複驗：**新增原本缺少的 `test:unit` script 後，於獨立暫存專案 `/tmp/g-task-3-test-unit-a86zt6ts` 執行 `npm run test:unit`，退出碼0，11份測試檔、88項全部通過。其中 Shipping 純函式24項、遷移1項、運費訂單整合13項；原有測試亦全數通過。未使用開發 SQLite，未呼叫綠界付款服務。

- **Unit Test：**`test/shipping.test.js` 24 項通過，涵蓋宅配120、超商60、1499／1500 邊界、偏遠與急件、疊加、滿額後仍加費、非法輸入及安全整數溢出；`test/shippingMigration.test.js` 驗證舊訂單金額與付款狀態不變、重複遷移不覆寫新金額。
- **API／前端回歸：**於暫存專案 `/tmp/g-task-3-shipping-validation-zw8s_tq0`、獨立 SQLite 及測試環境變數執行 `npm test`，11 份檔案、88 項全部通過。13 項 Shipping 訂單整合測試驗證後端重算、防止偽造金額、會員與後台詳情／會員列表、ECPay TotalAmount、非法輸入不改資料、建單交易回滾；前端測試涵蓋數量跨免運門檻及配送選項送出。
- **OpenAPI／編譯：**`npm run openapi`、Swagger Parser schema 驗證與 `npm run css:build` 通過。修正既有 legacy `/pay` summary 的 YAML 語法，產生器改為 failOnErrors，避免略過無效端點後仍宣稱成功。
- **瀏覽器實測：**本次實際使用 `mcp__playwright__browser_*`，依 ECPay skill 在獨立暫存服務 `http://localhost:3002` 執行；資料庫位於 `/tmp/g-task-3-shipping-preview-_ijmztrv`，未使用開發資料庫。登入後先確認空購物車，加入紫色鬱金香盆栽2件，商品小計1500。購物車預估宅配運費0；結帳勾選偏遠與急件後費用450、總額1950；切換超商後費用510、總額2010。
- **綠界實際模擬付款：**訂單 `ORD-20261203-5F06E`，id `7f38f846-f5fa-46a2-8975-0d39af2ebefc`。土地銀行 WebATM cashier 與 mock CurAmt 皆為2010，RC=0／交易成功，返回 `?payment=return` 後自動 QueryTradeInfo 驗證 paid。移除 query 再載入仍顯示商品1500、運費510、付款2010；唯讀 SQLite 核對一致。
- **本機服務升級：**付款測試完成後啟動專案3001服務，遷移前後唯讀比對原有1筆訂單的 `id/total_amount/status` 完全相同，新增欄位已存在，舊單運費0、subtotal等於原total_amount；`GET /js/shipping.js` 回200。
- **視覺與證據：**檢查結帳手機配置，實測 CSS viewport 320px／scrollWidth 320px；訂單桌面1440px／scrollWidth 1440px。工具所在瀏覽器縮放80%，依實際 CSS viewport 核對，未把工具輸入的實體尺寸誤記為 CSS 尺寸。畫面存 `test-results/ecpay/2026-12-03-shipping/` 的 `00-checkout-mobile.jpg`、`01-cashier.jpg`、`02-mock-webatm.jpg`、`03-paid-order.jpg`；檔案由忽略規則排除，不納入 commit、不建立 Markdown 圖片連結。
- 僅上述瀏覽器成功情境實跑；1499邊界、回滾與非法配送由自動測試驗證，未宣稱全部付款失敗情境也經瀏覽器驗證。

### 2026-12-03：更新後 skill 實跑（Shipping 變更前）

- **實際工具：**`mcp__cua_repl.js`／Codex in-app browser，使用其 Playwright locator、DOM／AX snapshot 與 `getScreenshot`。當次沒有 `mcp__playwright__browser_*`，不可記為 Playwright MCP 執行。
- **前置檢查：**沿用既有 `.env`，確認 JWT 已設定、`ECPAY_ENV=staging`、商店 `3002607`、`BASE_URL=http://localhost:3001`；`npm run css:build` 成功。服務最初載入相依套件較慢，最終成功監聽 3001。
- **Step 1–4 通過：**管理員登入、手機選單確認登入態，先確認會員購物車為空，再加入粉色玫瑰花束 1 件，於結帳頁點「建立訂單」。訂單 `ORD-20261203-0F977`，id `f6332e3e-afc1-4435-a840-ee7c49802900`，總額 NT$1,680，初始狀態待付款。
- **Step 5–6 通過：**點「前往綠界付款」，進入 staging cashier，選「網路ATM」及「台灣土地銀行」；關閉提醒後進入 `pay-stage.ecpay.com.tw/MockMPPost/LandWebAtm`，確認 `RC=0`、`MSG=交易成功`、`CurAmt=1680` 並按 Save。綠界顯示付款成功後需點「返回商店」，不是 Save 後直接回本站。
- **Step 7 通過：**回到 `/orders/f6332e3e-afc1-4435-a840-ee7c49802900?payment=return`，先顯示查詢中，接著自動驗證為「已付款／付款已完成／已確認付款，謝謝你的心意。」；重新整理仍為已付款。另以 SQLite 唯讀查詢核對 `status=paid`、會員購物車 0 件、玫瑰庫存由 30 降至 29，未以 mock 或直接改狀態代替付款。
- **證據限制：**cashier、mock WebATM、已付款三個畫面已由 `getScreenshot` 檢視，未另存圖檔；本次沒有新截圖路徑可連結。未覆蓋手動重新查詢、失敗付款或網路中斷情境，不將這些列為通過。新檔若由支援存檔的工具產生，統一存 `test-results/ecpay/<YYYY-MM-DD-HHmmss>/`，不提交 Git。

### 2026-12-03：提交範圍檢查

- 刪除未引用的 `G-task-2-assets/screenshot-localhost.png` 及空目錄；既有歷史 paid-order 畫面保留，連結見下方歷史訂單。
- 以暫存 Git repository、專案 work-tree 執行 `git check-ignore --no-index -v`，確認設計預覽、runtime 證據、設計 PDF、新 E2E 截圖、`.env`、SQLite 與編譯 CSS 均被忽略；本次文字變更與 `public/images/flowers/hero.png` 不被忽略。
- 既有設計匯出／證據共 23 檔、22,047,756 bytes（約 21.03 MiB），另刪除 248,189 bytes 的根目錄重複畫面。這是避免未來提交的大小，不代表已縮減 Git 歷史。
- 專案目錄沒有 `.git`：未檢查或變更原儲存庫索引，未建立 commit。若原儲存庫已追蹤圖檔，仍須依 `DEVELOPMENT.md` 的提交規範移出索引。

### 2026-11-17 驗證紀錄

- **實際完成的成功流程：**使用 Pencil MCP Browser／CDP 操作本機網站，完成註冊與登入、商品加入購物車、結帳建單、ECPay staging 土地銀行 WebATM 模擬付款，回站後 QueryTradeInfo 驗證訂單為 `paid`。測試訂單及環境細節見下方歷史紀錄與 `docs/plans/archive/2026-11-17-implement-pencil-frontstore.md`。
- **實際檢查的異常／邊界情境：**錯誤登入、空訂單、購物車刪除後空狀態、必填欄位與焦點；`tests/frontstore.test.js` 另涵蓋欄位錯誤阻止送出、付款查詢失敗不誤報成功、防止重複查詢等案例。這些紀錄不表示所有案例都在同一 E2E 流程執行。
- **瀏覽器工具說明：**當次未提供 Playwright MCP，實際操作使用 Pencil MCP Browser／CDP。`.agents/skills/ecpay-e2e-checkout/SKILL.md` 描述的是 Playwright MCP 的可重複流程定義，不是該次執行工具或獨立測試結果。
- **設計與響應式檢查：**前台頁面檢查 320px、390px 手機寬度與桌面畫面；已記錄 320px 無水平溢出。綠界付款驗證為 staging 模擬交易，不涉及實際扣款。
以下歷史紀錄保留當時的測試範圍與結果：

### 2026-11-17 商品排序驗證
- 在暫存專案與獨立 SQLite 執行，8 份測試檔、48 項測試全部通過。
- 排序回歸案例先於舊 SQL 重現失敗；修正後驗證粉色玫瑰刪除再插入、前後台跨 4 頁的商品順序，以及同時間新增商品的穩定順序。
- 付款相關測試使用測試用環境變數與既有 fetch mock，未呼叫綠界或變更開發資料。
- 本機服務重啟後，以實際 API 與 Playwright 檢查首頁卡片及管理商品列表，8 件商品順序均符合設計稿；粉色玫瑰仍為 NT$1,680、庫存 29。

### 2026-11-17 前台實作驗證
- 共 7 份測試檔、47 項測試通過；測試時將程式複製至暫存目錄，以獨立 SQLite 執行，避免污染開發資料。
- `tests/frontstore.test.js` 新增 13 項驗證：欄位錯誤阻止送出、登入失敗保留輸入、站內返回路徑限制、付款查詢失敗不誤報成功、防止重複查詢、保留後台自訂商品圖片。
- 已於 Pencil 瀏覽器實測：註冊、錯誤登入、空訂單、購物車數量增減、刪除／空購物車、表單必填與焦點、建單、綠界 staging 土地銀行 WebATM 付款、返回本站 QueryTradeInfo 驗證為 paid。
- 測試訂單 `ORD-20261117-B64C5`，總額 NT$2,960；商品為粉色玫瑰與白色百合，皆 1 件。歷史截圖曾存於 `docs/designs/flower-life-redesign/runtime/paid-order.png`；2026-12-03 重新盤點時該檔已不存在，故不提供失效連結，也不將此圖重新加入 commit。
- 首頁及各前台頁面於 320px 手機寬度無水平溢出，並檢查 390px 與桌面預覽；手機選單開關及焦點正常。
- Playwright MCP 本次未提供，採用 Pencil MCP Browser／CDP 執行實際瀏覽器操作。
- `npm run css:build` 與前台 JavaScript 語法檢查通過。

### 執行
```bash
npm test
```

### 歷史基線（2026-04-16）
- 測試檔：6
- 測試數：34
- 預期：全部通過
