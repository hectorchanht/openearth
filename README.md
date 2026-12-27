# OpenEarth

**[繁體中文](README.md) | [English](README.en.md)**

OpenEarth：一張互動、以發現為先的萬物地圖（地理、《山海經》、海洋與太空），讓地球上的人知道萬物在哪裡。

線上版：https://openearth.dawnstudio.app/
狀態：成長中。兩個地理館已上線：東亞（East Asia，2026-12-06）及東南亞（South-east Asia，2026-12-07），共用南海與菲律賓海。此行及頁面的 STATUS 部分須與實際上線內容保持一致。

## 檔案
- `index.html` — 頁面（EN / 繁中）：創立紀錄（END GOAL、ROADMAP、STATUS）、各館及館切換器。
- `hall.js` — 館的核心：驗證館與卡、解析跨館共用的卡、URL = 狀態、繪製地圖與卡。無 build，無 dependency。
- `halls/index.js` — 館的唯一有序清單。第一館為預設畫面。
- `halls/east-asia.js` — 第一館（UN M49 Eastern Asia，030）：國家、海、一則神話及其真實地點，各附來源。
- `halls/south-east-asia.js` — 第二館（UN M49 South-eastern Asia，035）。南海與菲律賓海借自第一館。
- `halls/<id>-land.js` — 自動產生（GENERATED）的地圖形狀。重建：下載 Natural Earth `ne_110m_admin_0_countries.geojson`
  （public domain，URL 在 `tools/make-land.js`），再執行 `node tools/make-land.js <file> <hall-id>`。地圖範圍取自該館的 `view`。
- `test.js` — `node test.js`。任何 push 之前必須通過（CI 於每次 push 執行；Cloudflare Pages 部署 `main`）。

## 測試強制執行的規則
- 每張卡只有一個真偽標籤：`fact`（事實）或 `legend`（傳說）。神話必為 legend，地理必為 fact。
- 每張卡至少有一個附標題的 https 來源，供讀者查證。
- 每個引用（國家的 `seas`、卡的 `links`）必須指向真實存在的卡；每個海至少鄰接一個國家。
- 神話必須連到一張真實地點卡：傳說與事實之間的連結，正是內容所在。
- 每館有自己的地圖 `view`（{ lon0, lon1, lat0, lat1, latRef }）；卡的 `at` 必須在範圍之內。
- 每項事實只有一個擁有者：兩館共用的卡只存於一館，另一館寫 `{ borrow: '<hall id>', id: '<card id>', at? }`
  （只可移動地圖標籤）。兩館均顯示通往對方的 chip。同一 card id 由兩館擁有即為不通過。
- URL = 狀態：`?hall=<id>&lang=zh&card=<id>` 可重現畫面。第一館不寫入 URL，因此未有館之前的連結
  （`?lang=zh&card=fajiu`）全部仍然有效；只有 card 的連結會開啟擁有該卡的館。
  不明的值會安全回退。
- 未通過檢查的卡不會顯示，頁面會如實說明（不會靜默略去）；載入失敗的館亦然。
- Media card：OG/Twitter tag 及 1200×630 的 `og.png`。

## 新增一張卡
`{ id, kind: country|sea|myth|place, label: fact|legend, name/where/body: { en, zh }, at: [lon, lat], sources: [{ title, url }], seas?: [ids], links?: [ids] }`
逐項事實對照來源，然後 `node test.js`、commit、push、線上檢查。

## 新增一館
1. `halls/<id>.js`，內含 `id, updated, name, view, mapAlt, title, intro, scope, cards`（照抄第二館的結構）。
2. 將 id 加入 `halls/index.js`；執行 `node tools/make-land.js <geojson> <id>`。
3. 在 `index.html` 載入 `halls/<id>-land.js` 及 `halls/<id>.js`，在 `<noscript>` 連結資料；更新 STATUS（EN + 繁中）及兩份 README（`README.md`、`README.en.md`）。
4. `node test.js`（會檢查接線）、commit、push，再以 MD5 核對線上檔案與 commit 一致。
所有館隨頁面一併載入（每館約 15–40 KB）；超過約 6 館後，改為按需載入所選的館。
