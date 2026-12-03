# GitHub Actions 測試

Workflow：`.github/workflows/test.yml`，名稱 `Unit and Integration Tests`。

## 觸發與環境

- 每次 push、pull_request 自動執行，也可於 Actions 使用 Run workflow 手動觸發。
- GitHub-hosted `ubuntu-latest`，Node.js24，先以 `npm ci --include=dev` 安裝 lockfile。
- [actions/checkout](https://github.com/actions/checkout) 與 [actions/setup-node](https://github.com/actions/setup-node) 使用已確認的 v6 commit SHA；Node.js24 符合目前 better-sqlite3 的 engines 條件。
- 僅 `contents: read` 權限，不保存 checkout credentials，不需要專案 secrets 或 `.env`。
- 設定 `NODE_ENV=test`、`TEST_DATABASE_PATH=:memory:`；測試自身也會先設定測試憑證與隔離 DB，不使用開發資料庫。
- 安裝時設定 `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`；不啟動服務、不執行 Playwright E2E，也不上傳報告或截圖。

## 兩個測試步驟

1. **Unit Test**：`npm run test:unit`。
2. **Integration Test**：`npm run test:integration`。

任一安裝或測試失敗都會使 job 失敗，沒有 continue-on-error。預設前一步失敗後停止後續步驟。
同一 ref 有新執行時取消較舊的 run，避免過時的結果混淆；job 最長執行10分鐘。

## 本機與遠端驗證

- 本機使用 js-yaml 解析，加上 actionlint 驗證 Actions 結構與 expressions。
- 乾淨副本安裝 lockfile 後，依序執行 Unit 與 Integration，不啟動額外服務。
- 本機測試通過不代表 GitHub 已執行。workflow 與對應測試程式須先推送到儲存庫，
  才能在 [Actions](https://github.com/zorakao/G-task-3/actions) 查看該次提交。
- 必須對照 run 的 head_sha 與本機提交，且 completed/conclusion=success，才記錄為 GitHub 通過；
  queued、in_progress、未推送或無紀錄都不能標示成功。

實際結果與限制記於 [TESTING.md](./TESTING.md)。測試產出與 Postman Collection 依 `.gitignore` 留在本機，不加入 commit。

## 使用 gh 查閱結果

先以 `gh auth status` 確認登入，再查詢最新 run：

```bash
gh run list --repo zorakao/G-task-3 --workflow test.yml --branch main --limit 5
```

將 `RUN_ID` 換成清單中的 id，檢查提交與每個測試步驟；仍在執行時可等待結束：

```bash
gh run view RUN_ID --repo zorakao/G-task-3 --json headSha,status,conclusion,jobs,url
gh run watch RUN_ID --repo zorakao/G-task-3 --exit-status
```

`--exit-status` 在遠端失敗時回傳非零退出碼。只把 headSha 對應目標提交、最終 success 的 run 記為通過；歷史成功不代表之後每個提交都已通過。


## 已驗證的遠端執行（2026-12-03）

[run 47117130460](https://github.com/zorakao/G-task-3/actions/runs/47117130460) 對應 commit `85d5199afb04a9493a28efa6f2581f857f6dbd36`，
已由 gh 核對 status=completed／conclusion=success。Unit 48項、Integration 55項全部通過，
安裝與兩個測試步驟皆成功；未執行 E2E。完成時間為 Asia/Tokyo 22:34:56。
