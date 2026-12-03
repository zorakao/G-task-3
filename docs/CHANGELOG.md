# Changelog

本專案更新日誌採 Keep a Changelog 風格管理。

## [Unreleased]

### Added
- GitHub Actions Unit／Integration workflow：push、PR 與手動觸發，Ubuntu／Node24，隔離 SQLite，不啟動服務或執行 E2E。
- 完整測試流程：獨立記憶體 SQLite Integration、既有3001站台 Playwright 綠界付款與成功截圖、OpenAPI 轉 Postman Collection；分開 test:unit／test:integration／test:e2e／postman 指令。測試模式禁止原資料庫，E2E 備份還原原購物車。
- Shipping 獨立模組、宅配／超商與偏遠／急件計價；建單保存商品小計與運費，ECPay 收取含運費總額。新增 test/ 單元與遷移測試及訂單整合回歸；前台提供配送選項與費用摘要，舊單金額保持不變。
- 以 Pencil MCP 完成前台重新設計：18 張桌面／手機頁面、3 張關鍵狀態板、共用元件與視覺變數；已套用至網站程式，交付見 `docs/designs/flower-life-redesign/README.md`。
- ECPay AIO 串接主流程：`/api/orders/:id/ecpay/checkout-data`（建立付款表單資料）。
- 本地主動查詢驗證流程：`/api/orders/:id/ecpay/verify` 呼叫 QueryTradeInfo 同步訂單狀態。
- 訂單詳情頁新增「前往綠界付款」與「重新查詢付款結果」互動。

### Changed
- 同步 docs 的測試指令、隔離 SQLite、E2E 副作用與 Postman 產物忽略規範；補上 GitHub Actions run 47117130460 的實際成功紀錄（Unit48／Integration55），完成 CI 計畫歸檔。
- 將 Pencil 全前台設計套用至 EJS／Vue：冷紫與花莖綠視覺、手機選單、欄位錯誤、空狀態、原生確認對話框及已驗證付款狀態；照片與 Vue 執行檔改用本地資產。
- 運費摘要與後端 Shipping 計價一致：宅配120、超商60，滿1500僅免宅配基本費；偏遠200與急件250另加，付款總額包含運費。
- 登入失敗保留表單錯誤，登入後僅允許站內返回路徑；付款狀態僅信任後端驗證結果。
- 付款主流程由「前端模擬成功/失敗」改為「導向 ECPay + 主動查詢驗證」。
- `PATCH /api/orders/:id/pay` 改標記為 Legacy/Test 用途。

### Fixed
- 更新 ECPay E2E skill 的登入欄位、建單／付款按鈕、checkout-data／verify API、回站參數與環境設定；截圖集中至被忽略的 test-results，設計匯出不納入提交，刪除未引用的根目錄重複截圖。
- 前後台商品列表依設計稿明確排序，修正刪除後還原的粉色玫瑰跑到列表末尾；跨頁順序保持一致。

## [1.0.0] - 2026-04-16

### Added
- 建立花卉電商核心 API：
  - Auth（註冊、登入、個資）
  - Products（列表、詳情）
  - Cart（雙模式：JWT / `X-Session-Id`）
  - Orders（建單、查詢、模擬付款）
  - Admin Products（CRUD）
  - Admin Orders（列表、詳情、狀態篩選）
- 建立前台頁面：首頁、商品詳情、購物車、結帳、登入、我的訂單、訂單詳情。
- 建立後台頁面：商品管理、訂單管理。
- 建立 Tailwind 主題色票與整體 UI 風格。
- 加入 OpenAPI 註解與 `npm run openapi` 產出流程。
- 建立完整專案文件體系：
  - `AGENTS.md`
  - `docs/README.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DEVELOPMENT.md`
  - `docs/FEATURES.md`
  - `docs/TESTING.md`
  - `docs/plans/`、`docs/plans/archive/`

### Security
- JWT 驗證採 `HS256`，token 內含角色資訊。
- 後台 API 強制 `authMiddleware + adminMiddleware`。
- 購物車 API 實作 token 優先的雙模式驗證流程。

### Changed
- 訂單付款流程目前以模擬狀態切換取代真實金流串接。
- `.env` 保留 ECPay 參數作為未來擴充預留。

### Tests
- 建立 6 份 API 測試檔，覆蓋主要成功與錯誤情境。
- 使用 Vitest 固定測試檔順序，降低共享資料狀態造成的不穩定。
