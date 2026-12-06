# OpenEarth

OpenEarth: one interactive, discovery-first map of everything — geography, the Classic of Mountains and Seas, the oceans, and space — so people on Earth know where everything is.

Live: https://openearth.dawnstudio.app/
Status: Growing — first geography hall live (East Asia, 2026-12-06). Keep this line and the page's STATUS section in step with what is actually live.

## Files
- `index.html` — the page (EN / 繁中). Founding record (END GOAL, ROADMAP, STATUS) plus the halls.
- `hall.js` — hall core: validates cards, renders the map and the cards. No build, no dependencies.
- `halls/east-asia.js` — the first hall's cards (countries, seas, one myth and its real place), each with sources.
- `halls/east-asia-land.js` — GENERATED map shapes. Rebuild: download Natural Earth `ne_110m_admin_0_countries.geojson`
  (public domain, URL in `tools/make-land.js`) and run `node tools/make-land.js <file>`.
- `test.js` — `node test.js`. Must pass before any push (CI runs it on every push; Cloudflare Pages deploys `main`).

## Rules the tests enforce
- Every card wears one truth label: `fact` (事實) or `legend` (傳說). Myths are always legend; geography always fact.
- Every card has at least one https source with a title, so a reader can check it.
- Every reference (a country's `seas`, a card's `links`) points at a real card; every sea touches some country.
- A myth must link to a real place card — the link between legend and fact is the content.
- URL = state: `?lang=zh&card=<id>` reproduces the view. Unknown values fall back safely.
- A card that fails its checks is not shown, and the page says so (no silent drops).
- Media card: OG/Twitter tags and a 1200×630 `og.png`.

## Adding a card
`{ id, kind: country|sea|myth|place, label: fact|legend, name/where/body: { en, zh }, at: [lon, lat], sources: [{ title, url }], seas?: [ids], links?: [ids] }`
Check every fact against its sources, then `node test.js`, commit, push, live-check.
