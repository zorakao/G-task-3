# Flower Shop Postman Collection

執行 `npm run postman`，先呼叫專案既有 `npm run openapi`，再由
`openapi-to-postmanv2` 將最新 `openapi.json` 轉為
`postman/flower-shop.postman_collection.json`（Collection v2.1）。這份 JSON 為本機產出，已由 `.gitignore` 排除，不提交 Git；新 clone 請執行 `npm run postman` 重建。

## 使用

1. 將 Collection JSON 匯入 Postman。
2. `baseUrl` 預設 `http://localhost:3001`，所有 API URL 使用 `{{baseUrl}}`。
3. 執行 Auth 的登入請求；預填本機 seed `admin@hexschool.com` / `12345678`。
   登入成功時 Tests script 自動保存 `data.token` 至 Collection 變數 `token`；HTTP 登入失敗會清除 token。
4. 需登入的會員／後台 API 使用 `Bearer {{token}}`。後台還會驗證 admin 權限。
5. 取得商品列表後自動保存首件有庫存商品的 `productId`；可用它加入購物車。
   讀購物車保存 `cartItemId`，建立訂單保存 `orderId`，後續路徑參數引用相應變數。
6. POST 建單範例含姓名、Email、地址、shippingMethod、isRemote、isExpress。

## Session 與認證

- 包含 `baseUrl`、`token`、`sessionId`，並加上方便操作的三個資源 id 變數。
- token 與 sessionId 在提交版本皆為空。Collection pre-request script 僅在 sessionId
  尚未設定時產生 UUID，之後會持續沿用。
- 購物車 API 會帶 `X-Session-Id: {{sessionId}}`；有 token 時自動加 Bearer，
  沒有時移除 Authorization 並用訪客 session，不送出空白 Bearer。
- 公開 API 使用 noauth。實際 token 不要另存回提交版本的 JSON。

Collection 包含原有後台新增／修改／刪除與 legacy 測試端點，供選擇性操作；
綠界瀏覽器實際付款請執行 `npm run test:e2e`，Collection 不會模擬銀行畫面。

產生器保留全部 OpenAPI operations，移除隨機 id／回應範例以維持可重複輸出；
`tests/postman.test.js` 驗證端點覆蓋、變數、JWT 保存、購物車雙模式與輸出穩定性。
