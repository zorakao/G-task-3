# 配送與運費

## 計算規則

| 項目 | 費用（新台幣元） | 滿商品小計 1,500 元時 |
| --- | --- | --- |
| 宅配基本運費 | 120 | 免基本費 |
| 超商取貨 | 60 | 仍收 60，不屬於宅配基本費 |
| 偏遠地區附加費 | 200 | 仍加收 |
| 當日急件附加費 | 250 | 仍加收 |

宅配與超商取貨擇一；偏遠與急件可同時成立，兩種配送方式皆可加收。
免運門檻只看商品小計，不包含配送費。總額 = 商品小計 + 運費合計。

| 商品小計 | 配送條件 | 運費合計 | 訂單總額 |
| --- | --- | --- | --- |
| 1,499 | 宅配 | 120 | 1,619 |
| 1,500 | 宅配 | 0 | 1,500 |
| 1,500 | 超商 | 60 | 1,560 |
| 1,000 | 宅配、偏遠、急件 | 570 | 1,570 |
| 1,500 | 宅配、偏遠、急件 | 450 | 1,950 |
| 1,500 | 超商、偏遠、急件 | 510 | 2,010 |

## 獨立模組

`src/utils/shipping.js` 提供純函式，不依賴 Express、SQLite 或瀏覽器。

```js
const { calculateShipping } = require('./src/utils/shipping');
const quote = calculateShipping({
  subtotal: 1500,
  shippingMethod: 'home',
  isRemote: true,
  isExpress: true
});
// quote.shippingFee === 450; quote.totalAmount === 1950
```

回傳包含 `subtotal`、配送條件、`baseFee`、`pickupFee`、`remoteFee`、
`expressFee`、`shippingFee`、`totalAmount`。小計必須是非負安全整數；
配送方式僅接受 `home` / `convenience`，附加條件須為 boolean。
非法輸入或總額溢出拋出 TypeError。省略配送條件時預設宅配、無附加費。

`GET /js/shipping.js` 僅公開此模組供前台預覽，不公開整個 src 目錄。
購物車預估一般宅配；結帳可選配送、偏遠及急件，更新金額明細。
最終金額以後端資料庫商品價格重算，不信任客戶端傳入的金額。

## 建立訂單 API

`POST /api/orders`，必須使用 JWT，沿用 `{ data, error, message }`。

```json
{
  "recipientName": "測試收件人",
  "recipientEmail": "recipient@example.com",
  "recipientAddress": "測試門市名稱及完整地址",
  "shippingMethod": "convenience",
  "isRemote": true,
  "isExpress": true
}
```

配送三個欄位選填，舊用戶端不傳時採 `home`、`false`、`false`。
`null`、字串 boolean、未支援配送方式都不是合法替代值，回 `400 VALIDATION_ERROR`。
本專案以明確傳入的偏遠／急件旗標計價，不自動辨識地址、配送時段或串接超商門市服務；
超商取貨時在收件地址填門市名稱與完整地址。

新增回應與持久化欄位：

| 欄位 | 型別 | 意義 |
| --- | --- | --- |
| `subtotal` | integer | 商品小計 |
| `shipping_fee` | integer | 運費合計 |
| `total_amount` | integer | 含運費的訂單總額 |
| `shipping_method` | string | `home` 或 `convenience` |
| `is_remote` / `is_express` | integer | SQLite 旗標，0 或 1；請求則使用 boolean |

例如上述請求的商品小計為 1,500 時，回應 `subtotal=1500`、`shipping_fee=510`、
`total_amount=2010`。會員建單、列表、詳情與後台列表／詳情均提供這些欄位。
ECPay 的 `TotalAmount` 直接使用訂單已保存的 `total_amount`，因此包含運費。

訂單、品項、扣庫存、清購物車仍在同一 transaction 內，錯誤時完整回滾。
無效配送條件不應建立訂單、扣庫存或清購物車。

## 資料庫升級與舊訂單

服務啟動時以 transaction 執行可重複的加欄位遷移。
既有訂單的 `subtotal` 回填原 `total_amount`，`shipping_fee=0`、配送為宅配、
附加旗標為 0，不補收、不重算既有 pending 或已付款訂單。再次啟動不覆寫新訂單的運費。
部署前依既有資料庫備份流程備份 SQLite；應用需重啟以套用遷移。

## 測試

- `npx vitest run test/shipping.test.js`：純函式單元測試。
- `npx vitest run test/shippingMigration.test.js`：舊訂單金額保存與重複遷移。
- `npx vitest run tests/shippingOrders.test.js`：後端重算、欄位持久化、付款金額、驗證失敗與 transaction 回滾。
- `npm test`：包含原有 API、前端與新增 `test/` 測試的完整回歸。
- `npm run test:unit`：Shipping／前端行為／Postman 與遷移測試。
- `npm run test:integration`：API 與配送訂單全流程，包含 DB 寫入與回滾。
- `npm run test:e2e`：直接使用既有3001服務實際付款，會建立本機訂單與扣庫存。

Vitest 已自動使用記憶體 SQLite；不需複製專案，也不修改原 database.sqlite。遷移測試使用獨立暫存檔並自動清除。
自動測試截圖不納入 commit，依 `TESTING.md` 的產出規範處理。
