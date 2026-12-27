# OpenEarth

**[繁體中文](README.md) | [English](README.en.md)**

OpenEarth: one interactive, discovery-first map of everything — geography, the Classic of Mountains and Seas, the oceans, and space — so people on Earth know where everything is.

Live: https://openearth.dawnstudio.app/
Status: Growing — two geography halls live: East Asia (2026-12-06) and South-east Asia (2026-12-07), sharing the South China Sea and the Philippine Sea. Keep this line and the page's STATUS section in step with what is actually live.

## Files
- `index.html` — the page (EN / 繁中). Founding record (END GOAL, ROADMAP, STATUS) plus the halls and the hall switcher.
- `hall.js` — hall core: validates halls and cards, resolves shared cards across halls, URL = state, renders map and cards. No build, no dependencies.
- `halls/index.js` — the one ordered list of halls. The first hall is the default view.
- `halls/east-asia.js` — hall 1 (UN M49 Eastern Asia, 030): countries, seas, one myth and its real place, each with sources.
- `halls/south-east-asia.js` — hall 2 (UN M49 South-eastern Asia, 035). Borrows the South China Sea and the Philippine Sea from hall 1.
- `halls/<id>-land.js` — GENERATED map shapes. Rebuild: download Natural Earth `ne_110m_admin_0_countries.geojson`
  (public domain, URL in `tools/make-land.js`) and run `node tools/make-land.js <file> <hall-id>`. The map box comes from the hall's `view`.
- `test.js` — `node test.js`. Must pass before any push (CI runs it on every push; Cloudflare Pages deploys `main`).

## Rules the tests enforce
- Every card wears one truth label: `fact` (事實) or `legend` (傳說). Myths are always legend; geography always fact.
- Every card has at least one https source with a title, so a reader can check it.
- Every reference (a country's `seas`, a card's `links`) points at a real card; every sea touches some country.
- A myth must link to a real place card — the link between legend and fact is the content.
- Each hall has its own map `view` ({ lon0, lon1, lat0, lat1, latRef }); a card's `at` must fall inside it.
- One owner per fact: a card two halls share lives in one hall; the other writes `{ borrow: '<hall id>', id: '<card id>', at? }`
  (it may only move the map label). Both halls then show a chip to the other. A card id owned by two halls fails.
- URL = state: `?hall=<id>&lang=zh&card=<id>` reproduces the view. The first hall is left out of the URL, so every link
  from before halls existed (`?lang=zh&card=fajiu`) still works; a card-only link opens the hall that owns the card.
  Unknown values fall back safely.
- A card that fails its checks is not shown, and the page says so (no silent drops); so does a hall that fails to load.
- Media card: OG/Twitter tags and a 1200×630 `og.png`.

## Adding a card
`{ id, kind: country|sea|myth|place, label: fact|legend, name/where/body: { en, zh }, at: [lon, lat], sources: [{ title, url }], seas?: [ids], links?: [ids] }`
Check every fact against its sources, then `node test.js`, commit, push, live-check.

## Adding a hall
1. `halls/<id>.js` with `id, updated, name, view, mapAlt, title, intro, scope, cards` (copy hall 2's shape).
2. Add the id to `halls/index.js`; run `node tools/make-land.js <geojson> <id>`.
3. Load `halls/<id>-land.js` and `halls/<id>.js` in `index.html`, link the data in `<noscript>`; update STATUS (EN + 繁中) and both README files (`README.md`, `README.en.md`).
4. `node test.js` (it checks the wiring), commit, push, live-check the served files' MD5 against the commit.
All halls load with the page (each is ~15–40 KB); past ~6 halls, load the selected hall on demand instead.
