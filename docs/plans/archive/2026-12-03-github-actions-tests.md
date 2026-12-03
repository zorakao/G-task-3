# GitHub Actions Unit／Integration

## User Story

程式碼推送或建立 PR 時自動執行 Unit 與 Integration，檢查結果可在 GitHub Actions 查閱。

## Spec

- `.github/workflows/test.yml` 監聽 push、pull_request，並支援 workflow_dispatch。
- Ubuntu + Node.js24，npm ci 安裝 lockfile 依賴；Unit 與 Integration 為兩個明確步驟。
- 使用現有記憶體 SQLite 設定，不需要 .env、GitHub secrets、前後端服務或 E2E。
- contents:read；官方 action 固定 commit SHA；不保存 checkout credentials、不上傳測試產出。
- 本機 YAML／workflow 檢查、兩組測試與實際遠端 run 狀態分開記錄，不以本機通過冒充 GitHub 通過。

## Tasks

- [x] 建立 workflow 與文件。
- [x] 驗證 YAML／workflow 與本機 Unit、Integration。
- [x] 使用者手動推送後，透過 gh 確認 GitHub Actions 實際結論。


## 本機驗證

- js-yaml 解析與 actionlint v1.7.12 通過；兩個 run steps 分別為 Unit、Integration，無 E2E／服務。
- 於乾淨 git archive 副本 `/tmp/g-task-3-ci-validation-68jug021` 使用 Node24，依序執行 npm ci --include=dev、test:unit、test:integration。
- Unit 6份／48項、Integration 9份／55項通過；原 SQLite 與 WAL 內容指紋相同。
- Codex 執行環境禁止推送；使用者手動推送後，已透過 gh 確認遠端 main 與 run head_sha 對應 commit `85d5199afb04a9493a28efa6f2581f857f6dbd36`。

## 遠端結果

- [run 47117130460](https://github.com/zorakao/G-task-3/actions/runs/47117130460)：completed／success，Ubuntu Node24 job 成功。
- Unit Test：6份／48項；Integration Test：9份／55項，遠端步驟與日誌均已核對。
- 完成時間：2026-12-03 22:34:56（Asia/Tokyo）。未執行 E2E、不啟動服務。
- docs/TESTING.md 與 docs/CI.md 已補上實際遠端驗證紀錄，計畫歸檔。
