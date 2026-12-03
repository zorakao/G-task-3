# ECPay skill 與產出檔整理

## User Story

維護者可依目前前台重跑綠界 staging 結帳，並只提交程式、流程文件與必要網站資源。

## Spec

- 以 EJS、前台 JavaScript、orderRoutes 與 ecpayService 核對 Step 0–7、環境設定、付款與查詢結果。
- 優先 Playwright MCP；若未提供，記錄實際替代瀏覽器工具，僅將實跑項目列為通過。
- 刪除未引用的 G-task-2-assets 重複畫面；既有 paid-order 圖片保留為本機歷史證據並補連結。
- 新截圖集中 test-results/ecpay/<run-id>/；設計匯出 PNG、PDF 與 runtime 證據不提交，網站實際使用的 public/images 資源保留。
- 不初始化 Git、不提交環境設定、資料庫或測試產出；此專案副本沒有 .git，無法判斷已追蹤與暫存狀態。

## Tasks

- [x] 更新 skill 與文件。
- [x] 清理重複圖檔並設定精準忽略規則。
- [x] 實跑 Step 1–7 並記錄結果。
- [x] 核對提交範圍與文件連結，完成後歸檔。


## 結果

- 實際以 CUA in-app browser 的 Playwright locator 完成 staging 土地銀行 WebATM；訂單 `ORD-20261203-0F977`，NT$1,680，回站自動驗證及重新整理後皆 paid。
- 三個里程碑畫面已檢視，未存成新圖檔；沒有將未執行的付款失敗／重查情境記為通過。
- 忽略規則經暫存 Git repository 的 check-ignore 驗證；不忽略文字變更與網站必要圖片。
- 預計提交文字：`.agents/skills/ecpay-e2e-checkout/SKILL.md`、`.gitignore`、`docs/TESTING.md`、`docs/DEVELOPMENT.md`、`docs/CHANGELOG.md`、`docs/designs/flower-life-redesign/README.md` 及本歸檔計畫；若原本追蹤根目錄重複截圖，納入其刪除。
- 本次不提交新的 binary、環境設定、資料庫或依賴變動。既有設計匯出保留本機並忽略；原儲存庫若已追蹤，仍需移出索引。未提供 Git metadata，故未執行 staging／commit／歷史重寫。
