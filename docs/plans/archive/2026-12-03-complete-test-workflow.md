# 完整測試流程

## User Story

維護者可分別執行 Unit、Integration、既有站台綠界 E2E，並匯出可提交的 Postman Collection。

## Spec

- Vitest 使用記憶體 SQLite；測試模式拒絕開啟原專案 database.sqlite。遷移測試使用可清除的獨立暫存檔。
- Integration 逐案例建立會員、商品與購物車，檢查訂單與明細、費用、總額、庫存及清車；以故障注入驗證交易回滾。
- Playwright 直接連到已啟動的 localhost:3001，不使用 webServer、不啟動替代服務；admin 登入、土地銀行 WebATM 實際 staging 付款，回站驗證 paid 並存成功截圖。
- E2E 原購物車先備份，透過 API 暫時移出並在 finally 還原相同商品與數量，只付款新測試商品；只選 staging。結果截圖／報告不提交 Git。
- npm run postman 執行既有 OpenAPI generator，再用 openapi-to-postmanv2 轉換、補變數及登入保存 JWT，JSON Collection 依最新要求留在本機、不提交 Git。
- 四個指令分工與資料副作用、測試結果皆寫入 docs；不把定義當作已驗證結果。

## Tasks

- [x] 隔離 SQLite 與測試設定。
- [x] Integration 全流程與失敗回滾測試。
- [x] Playwright 可執行 E2E 與付款後回站成功截圖。
- [x] OpenAPI／Postman 產生與驗證。
- [x] 執行四項指令、記錄結果與歸檔。


## 結果

- test:unit 6份／48項、test:integration 9份／55項全通過；npm test 合併15份／103項通過。
- Unit／Integration 前後比對原 database.sqlite 與 WAL 的 SHA-256 完全相同。新 checkout 案例逐案 savepoint 回滾，遷移暫存 DB finally 刪除。
- test:e2e 使用既有3001、不啟動伺服器，Playwright Test CLI／Chromium 實際完成 staging 土地銀行 WebATM，1項通過。訂單 ORD-20261203-80F29：750＋510＝1260，回站及重載皆 paid，庫存減1。
- 發現原 admin 購物車向日葵2件，流程改為先備份暫存、finally API 還原，避免一併付款；還原後商品數量已核對，cart line id 可重建。加入3項保護機制單元測試。
- 成功圖位於 test-results/ecpay/2026-12-03-202234，包含綠界付款成功與回站已付款畫面，Git忽略；只在文字文件記錄證據位置。
- 首次瀏覽器啟動受macOS sandbox阻擋，改用允許Chromium程序的執行權限；登入轉頁 response body 競態已修正，其他失敗前置檢查未建單付款。
- npm run postman 重建 OpenAPI 並生成21請求的 Collection v2.1；變數、JWT自動保存、Bearer／Session、JSON解析與穩定輸出測試通過。
- README、docs、AGENTS、ECPay skill 已同步。此次未建立 commit，也未推送 GitHub。
