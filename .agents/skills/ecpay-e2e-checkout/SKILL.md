---
name: ecpay-e2e-checkout
description: >-
  Run an end-to-end purchase + checkout flow against the local 花卉電商
  (Flower Shop) app using Playwright MCP when available — log in, add a product,
  create an order, pay through ECPay 綠界 staging, and verify 已付款. Use for
  E2E checkout, 購買流程, 綠界 payment, 網路銀行 / 網路ATM / WebATM /
  台灣土地銀行, and validation of the cart, orders, or payment-status query.
---

# 花卉電商 ECPay E2E 結帳流程

目標：透過實際瀏覽器完成 staging 模擬付款，回站經後端 QueryTradeInfo
驗證，讓訂單詳情顯示 **已付款**。不可用 legacy `/pay` 或直接更新資料庫
代替綠界付款與驗證。

優先使用 Playwright MCP（`mcp__playwright__browser_*`）。若當次未提供，
可用可用的瀏覽器工具完成相同步驟，並在 `docs/TESTING.md` 記錄實際工具、
日期、訂單及逐步結果；不可把流程定義當成已執行證據。
介面改動時先核對 `views/pages/*.ejs`、`public/js/pages/*.js`、
`src/routes/orderRoutes.js` 與 `src/services/ecpayService.js`。

## Preconditions

- 在專案根目錄執行 `npm install`（已有可用依賴可略過）。
- 尚無 `.env` 時執行 `cp .env.example .env`，不要覆蓋既有設定。
  將 `JWT_SECRET` 改為本機專用隨機值，例如用下列指令產生後填入 `.env`：
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`。
  `app.js` 透過 dotenv 載入；`server.js` 缺少 `JWT_SECRET` 時直接結束。
  不可提交 `.env`。
- 綠界設定由 `src/services/ecpayService.js` 從環境變數讀取；專案沒有
  `src/utils/ecpay.js`。使用 `.env.example` 的公開測試商店及金鑰：
  `ECPAY_MERCHANT_ID=3002607`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`，並確認
  `ECPAY_ENV=staging`，未指向正式商店。staging 不涉及實際扣款。
- `BASE_URL=http://localhost:3001` 須符合瀏覽器使用的本站網址；它決定
  綠界回站 URL。勿混用 localhost 與 127.0.0.1 的登入態。
- 預設 seed 管理員：`admin@hexschool.com` / `12345678`。若 seed 時有
  自訂 `ADMIN_EMAIL` / `ADMIN_PASSWORD`，改用該環境實際帳號。
- 瀏覽器需連到 `payment-stage.ecpay.com.tw`、`pay-stage.ecpay.com.tw`；
  Node 伺服器也需連到 `payment-stage.ecpay.com.tw` 呼叫 QueryTradeInfo。
- 此流程會新增本機訂單、扣庫存並清空該帳號購物車。使用測試環境，
  先記錄既有購物車內容，避免把原有商品一起下單。

## 可重複執行的 Playwright Test CLI

專案已提供 `npm run test:e2e`，由 `e2e/ecpay-checkout.spec.js` 執行下列同一流程。
該指令固定連到已啟動的 `http://localhost:3001`，沒有 webServer，不會啟動新伺服器。
原管理員購物車會先寫 cart-backup.json，透過 API 暫時移出，finally 還原相同商品與數量
（cart line id 可能重建）；測試期間不要同時修改同帳號購物車，只付款新測試商品。
只允許 staging，retries=0，避免自動建立重複訂單。實際執行時請記為 Playwright Test CLI，
不要誤記為 Playwright MCP；若有使用 MCP 操作則另記實際工具。
CLI 成功會留下 cashier、mock、綠界付款成功與回站已付款四張圖，全部在 test-results/ecpay，
不納入 commit。需要首次安裝瀏覽器時執行 `npx playwright install chromium`。

## Step 0 — 啟動與檢查服務

使用者指定現有已啟動站台時，僅檢查服務；不得因測試失敗另啟動伺服器或切換 port。

1. `curl -s -o /dev/null -w '%{http_code}' http://localhost:3001/` 應回 `200`。
2. 確認 CSS 已編譯；缺少 `public/css/output.css` 時執行 `npm run css:build`。
3. 未啟動時執行 `npm run start`（編譯 CSS 並啟動），或 CSS 已就緒時
   執行 `npm run dev:server`，以持續執行的 terminal session 保持服務。
4. 有限次輪詢健康檢查；未就緒先看程序輸出，避免無限等待。

## Step 1 — 登入

1. `browser_navigate` → `http://localhost:3001/login`，再 `browser_snapshot`。
2. 保持 **登入** tab，填入：
   - `#member-email`（label **電子郵件**，placeholder `you@example.com`）
     → `admin@hexschool.com`。
   - `#member-password`（label **密碼**）→ `12345678`。
3. 點 `button[type="submit"]` **登入**；注意頁面也有同名 tab。
4. 無 redirect 參數時回到 `/`，桌面導覽顯示 **我的訂單**、**後台管理**、
   **登出**。手機版先點 **開啟選單** 檢查登入狀態。

## Step 2 — 加入商品

1. 首頁選有庫存商品（例如 **粉色玫瑰花束**），進入 `/products/:id`。
2. 詳情顯示現貨；用 accessible name **減少數量** / **增加數量** 調整
   數量，預設 1。不要以圖示內的 `−` / `+` 當唯一 selector。
3. 點 **加入購物車**，等待 **已加入購物車** 與購物車徽章更新。
   **已售完** 按鈕停用時改選其他商品。

## Step 3 — 購物車 → 結帳

1. 導航至 `http://localhost:3001/cart`，確認商品、數量及總額符合本次測試。
   若有原有品項，先處理測試資料，不要直接結帳。
2. 點 **前往結帳**，應到 `/checkout` 並顯示 **確認收件資訊**。
   未登入時會到 `/login?redirect=/checkout`；登入後需再確認會員購物車。

## Step 4 — 建立訂單

1. 填入：
   - `#recipient-name`（**收件人姓名**）→ `綠界測試管理員`。
   - `#recipient-email`（**電子郵件**）→ `admin@hexschool.com`。
   - `#recipient-address`（**收件地址**，textarea）→ `台北市信義區測試路 1 號`。
2. 點 **建立訂單**；前端呼叫 `POST /api/orders`。
3. 等待 `/orders/:id`，記錄 URL 的 id、訂單編號、品項與金額；狀態應為
   **待付款**。建單成功會扣庫存並清空購物車，不要重複送出。

## Step 5 — 前往綠界

1. 訂單詳情點 **前往綠界付款**。
2. 前端以 Bearer JWT 呼叫 `POST /api/orders/:id/ecpay/checkout-data`，
   取得 `{ data: { action, method, fields }, error, message }`，建立並送出表單。
3. 等待 `https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5`，核對
   商品與總額。若落在正式站，停止測試並修正環境。

## Step 6 — 網路ATM／台灣土地銀行模擬付款

1. cashier 選 **網路ATM**（WebATM，對應網路銀行付款情境）。
2. 在 **選擇銀行** 下拉選單選 **台灣土地銀行**；Playwright MCP 使用
   `browser_select_option`，其他工具使用各自支援的下拉操作。
3. 擷取 cashier 證據後點 **前往付款**。若出現提醒 modal，點 **關閉**，
   等待 `https://pay-stage.ecpay.com.tw/MockMPPost/LandWebAtm`。
4. 核對 mock 表單 `RC=0`、`MSG=交易成功`、`CurAmt` 等於訂單總額，
   擷取證據後點 **Save**。成功流程不可修改成失敗代碼。
5. Save 後先到綠界的 **付款成功** 結果頁，點 **返回商店**。
   最終應回到 `/orders/:id?payment=return`，記錄實際 URL；Save 並非直接回站。

## Step 7 — 驗證付款

1. 回站先載入 `GET /api/orders/:id`；有 payment query 且訂單 `pending`
   時，前端自動呼叫一次 `POST /api/orders/:id/ecpay/verify`。
2. 若仍 **待付款**／**尚未確認付款完成，請稍後重新查詢。**，待查詢完成
   再點 **重新查詢付款結果**；查詢中為停用的 **查詢中…** 按鈕。
3. 成功標準：狀態 **已付款**、摘要 **付款已完成**、提示
   **已確認付款，謝謝你的心意。**，並提供 **繼續選花**。
   verify 回應 `data.order.status` 應為 `paid`，不可只以回站 URL 判定成功。
4. 重新整理 `/orders/:id`，確認仍 **已付款**，擷取最終證據。
5. 查詢失敗時 API 回 `502 ECPAY_QUERY_FAILED`，頁面顯示
   **暫時無法確認付款結果。請稍後重新查詢，目前訂單狀態尚未更新。**。
   檢查 Node 連線、綠界回應與環境設定，不可一律斷定是網路問題，
   也不可手動改 paid；排除原因後重按 **重新查詢付款結果**。

## Evidence to capture

- 新證據集中至專案根目錄 `test-results/ecpay/<YYYY-MM-DD-HHmmss>/`。
  先建立資料夾，再使用 `browser_take_screenshot` 或實際工具的截圖 API：
  `01-cashier.jpg`、`02-mock-webatm.jpg`、`03-paid-order.jpg`。
  若工具只支援 PNG 可用同名 `.png`；格式與檔名必須符合實際輸出。
- 若工具僅能回傳畫面、不能存檔，記錄「畫面已檢視、未存檔」，不可捏造檔案。
- 自動化測試截圖一律不得加入 commit，包含成功／失敗畫面、視覺比對實際畫面
  與差異圖，以及瀏覽器工具驗證截圖。`test-results/` 已被 Git 忽略；
  不得改存受追蹤目錄或用 `git add -f` 強制提交。設計匯出 PNG/PDF、
  影片及 trace 也留在本機或另存 artifact，不建立根目錄 assets 截圖資料夾。
- `docs/designs/flower-life-redesign/runtime/paid-order.png` 是歷史證據的舊路徑；
  2026-12-03 重新盤點時已不存在，不重新加入 commit，也不新增失效連結。
- Git 僅提交文字紀錄；需分享截圖時另存測試 artifact 或專案外部儲存，
  不新增指向未提交本機截圖的 Markdown 連結。已追蹤截圖依 `docs/DEVELOPMENT.md`
  移出索引，不能只依賴 `.gitignore`。
- 文件記錄日期、實際工具、訂單編號、總額、回站與驗證結果、證據取得方式；
  中途受阻時逐步標示已完成／未驗證，不能把後續步驟列為通過。

## Common failure modes

| 現象 | 檢查／處理 |
| --- | --- |
| `Fatal: JWT_SECRET is not set` | 建立 `.env` 並設定 JWT_SECRET，再啟動 |
| 付款資料 `500 ECPAY_CONFIG_ERROR` | 核對 `.env` 綠界三個必要值與 staging 環境 |
| verify `502 ECPAY_QUERY_FAILED` | 檢查服務端連線、設定及綠界回應；修復後重新查詢 |
| 綠界已付款但本站仍待付款 | 等待同步後重新查詢；notify 僅回 `1|OK`，不更新本機訂單 |
| 顯示已售完、無法加入 | 選擇有庫存商品 |
| modal 擋住付款 | 點 modal 的關閉按鈕並觀察下一頁 |
| 結帳導向登入 | 在相同瀏覽器／origin 登入，核對會員購物車 |
