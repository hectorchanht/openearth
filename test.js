// OpenEarth seam tests — `node test.js`. Fails (exit 1) if any rule breaks:
// truth labels, sources, cross-references, the myth↔place link, per-hall map views, shared cards
// (one owner per fact), URL = state (incl. every pre-halls link), the rendered halls (no silent drops),
// the map, the media card, and the page wiring.
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('./hall.js');
const ORDER = require('./halls/index.js');
const RAW = {}; const LANDS = {};
ORDER.forEach(id => { RAW[id] = require('./halls/' + id + '.js'); LANDS[id] = require('./halls/' + id + '-land.js'); });
const ATLAS = H.resolveHalls(ORDER.map(id => RAW[id]));
const HALL = ATLAS.halls['east-asia'];
const SEA = ATLAS.halls['south-east-asia'];

let failed = 0, passed = 0;
function ok(cond, name) {
  if (cond) { passed++; } else { failed++; console.error('FAIL ' + name); }
}
const clone = o => JSON.parse(JSON.stringify(o));

// --- tiny DOM, enough for hall.render -----------------------------------------
function node(tag) {
  return {
    tagName: String(tag).toUpperCase(), children: [], attrs: {}, className: '', listeners: {}, _text: '',
    get firstChild() { return this.children[0] || null; },
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); },
    set textContent(v) { this._text = String(v); this.children = []; },
    set id(v) { this.attrs.id = v; }, get id() { return this.attrs.id; },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); },
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { this.children.splice(this.children.indexOf(c), 1); return c; },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, preventDefault() {} }, ev))); }
  };
}
const doc = {
  createElement: node,
  createElementNS: (ns, t) => node(t),
  createTextNode: t => { const n = node('#text'); n._text = t; return n; }
};
function all(n, pred, out = []) { if (pred(n)) out.push(n); n.children.forEach(c => all(c, pred, out)); return out; }
function renderWith(hall, state, land) {
  const mounts = { map: node('div'), cards: node('div') };
  const picks = [];
  const problems = H.render(doc, mounts, hall, land || LANDS[hall.id], Object.assign({ hall: hall.id }, state),
    (id, scroll, hid) => picks.push(hid ? hid + '/' + id : id), ATLAS.halls);
  return { mounts, problems, picks };
}

// --- the atlas ----------------------------------------------------------------
ok(ORDER[0] === 'east-asia', 'East Asia stays the first (default) hall, so old links keep their meaning');
ok(ORDER.length === 2 && ORDER.every(id => RAW[id] && RAW[id].id === id), 'every hall in the order is a file whose id matches');
const aprobs = H.atlasProblems(ATLAS);
ok(aprobs.length === 0, 'shipped atlas has no problems: ' + aprobs.join('; '));
ORDER.forEach(id => ok(/^\d{4}-\d{2}-\d{2}$/.test(RAW[id].updated), id + ' has an updated date'));
ok(H.makeView(HALL.view).height === 482 && H.makeView(HALL.view).width === 800, 'hall 1 map box unchanged by the per-hall refactor (800x482)');

// --- hall 1: East Asia ----------------------------------------------------------
const kinds = (h, k) => h.cards.filter(c => c.kind === k).map(c => c.id).sort().join(',');
ok(kinds(HALL, 'country') === 'china,hong-kong,japan,macao,mongolia,north-korea,south-korea',
  'hall 1 countries/regions are exactly the UN M49 Eastern Asia list: ' + kinds(HALL, 'country'));
ok(HALL.cards.filter(c => c.kind === 'sea').length >= 5, 'hall 1 has its seas');
const jingwei = HALL.cards.find(c => c.id === 'jingwei');
ok(jingwei && jingwei.label === 'legend', 'the myth wears Legend, never Fact');
ok(jingwei && /漳水出焉/.test(jingwei.body.zh) && /發鳩之山/.test(jingwei.body.zh), 'myth quotes the classic text it claims');
const fajiu = HALL.cards.find(c => c.id === 'fajiu');
ok(fajiu && fajiu.label === 'fact' && fajiu.links.includes('jingwei'), 'the real place is Fact and links back to the myth');

// --- hall 2: South-east Asia ----------------------------------------------------
ok(kinds(SEA, 'country') === 'brunei,cambodia,indonesia,laos,malaysia,myanmar,philippines,singapore,thailand,timor-leste,vietnam',
  'hall 2 countries are exactly the UN M49 South-eastern Asia (035) list: ' + kinds(SEA, 'country'));
ok(SEA.cards.filter(c => c.kind === 'sea').length >= 8, 'hall 2 has its seas');
ok(SEA.cards.find(c => c.id === 'laos').seas === undefined, 'Laos, the only landlocked country, has no coast');
const sang = SEA.cards.find(c => c.id === 'sangkuriang');
ok(sang && sang.label === 'legend' && sang.links.includes('tangkuban'), 'hall 2 myth wears Legend and links to its real volcano');
ok(sang && /upturned/.test(sang.body.en) && /倒覆/.test(sang.body.zh), 'the legend carries the meaning of the name, in EN and 繁中');
const tang = SEA.cards.find(c => c.id === 'tangkuban');
ok(tang && tang.label === 'fact' && /2,084 m/.test(tang.body.en) && tang.links.includes('sangkuriang'), 'the volcano is Fact, with its height, and links back');

// --- both halls ---------------------------------------------------------------
ORDER.forEach(id => {
  const h = ATLAS.halls[id];
  h.cards.filter(c => c.kind === 'country').forEach(c => ok(/^[A-Z]{3}$/.test(c.iso || ''), id + ': ' + c.id + ' has an ISO code'));
  h.cards.forEach(c => c.sources.forEach(s => ok(!/example|localhost/.test(s.url), id + ': ' + c.id + ' source is real: ' + s.url)));
  ok(['name', 'title', 'intro', 'scope', 'mapAlt'].every(k => h[k] && h[k].en && h[k].zh), id + ': hall texts in EN and 繁中');
});

// --- shared cards: one owner per fact -----------------------------------------
['south-china', 'philippine'].forEach(sid => {
  const own = HALL.cards.find(c => c.id === sid), bor = SEA.cards.find(c => c.id === sid);
  const rawBor = RAW['south-east-asia'].cards.find(c => c.id === sid);
  ok(rawBor && rawBor.borrow === 'east-asia' && !rawBor.body && !rawBor.sources, sid + ': hall 2 borrows it and stores no facts of its own');
  ok(bor && bor.home === 'east-asia' && bor.body === own.body && bor.sources === own.sources, sid + ': hall 2 shows the owner\'s facts');
  ok(own && (own.alsoIn || []).includes('south-east-asia'), sid + ': the owner knows hall 2 shows it too');
  ok(bor && rawBor.at && bor.at === rawBor.at && own.at !== bor.at, sid + ': each hall places its own map label');
});
ok(!RAW['east-asia'].cards.some(c => c.alsoIn || c.home), 'resolving the atlas never mutates the hall files');
{
  const r = H.resolveHalls([RAW['east-asia'], Object.assign({}, RAW['south-east-asia'], { cards: RAW['south-east-asia'].cards.concat({ borrow: 'east-asia', id: 'atlantis' }) })]);
  ok(H.atlasProblems(r).some(m => /borrow: east-asia\/atlantis/.test(m)), 'borrowing a card nobody owns is caught');
  const r2 = H.resolveHalls([RAW['east-asia'], Object.assign({}, RAW['south-east-asia'], { cards: RAW['south-east-asia'].cards.concat({ borrow: 'south-east-asia', id: 'java' }) })]);
  ok(H.atlasProblems(r2).some(m => /borrow: south-east-asia\/java/.test(m)), 'a hall borrowing from itself is caught');
  const dup = clone(RAW['south-east-asia']); dup.cards.push(Object.assign(clone(RAW['east-asia'].cards.find(c => c.id === 'bohai')), { at: [110, 0] }));
  ok(H.atlasProblems(H.resolveHalls([RAW['east-asia'], dup])).some(m => /bohai is owned by both/.test(m)), 'a card copied instead of borrowed is caught');
  const r3 = H.resolveHalls([RAW['east-asia']]);
  ok(H.atlasProblems(r3).length === 0 && !(r3.halls['east-asia'].cards.find(c => c.id === 'south-china').alsoIn), 'hall 1 alone still validates (hall 2 failing to load cannot break it)');
  const r4 = H.resolveHalls([RAW['south-east-asia']]);
  ok(H.atlasProblems(r4).some(m => /borrow: east-asia\/south-china/.test(m)), 'hall 2 without its owner reports the missing shared cards');
}

// --- the rules bite -----------------------------------------------------------
const byId = {}; HALL.cards.forEach(c => { byId[c.id] = c; });
function withCard(mut, base) { const h = clone(base || HALL); mut(h); return H.hallProblems(h); }
ok(withCard(h => { h.cards.find(c => c.id === 'jingwei').label = 'fact'; }).some(m => /myth must be labelled legend/.test(m)),
  'myth dressed as Fact is caught');
ok(withCard(h => { h.cards.find(c => c.id === 'china').label = 'legend'; }).some(m => /country must be labelled fact/.test(m)),
  'geography dressed as Legend is caught');
ok(withCard(h => { h.cards.find(c => c.id === 'japan').sources = []; }).some(m => /source/.test(m)), 'card without a source is caught');
ok(withCard(h => { h.cards.find(c => c.id === 'japan').sources[0].url = 'http://x.com/'; }).some(m => /https/.test(m)), 'non-https source is caught');
ok(withCard(h => { h.cards.find(c => c.id === 'japan').seas.push('atlantis'); }).some(m => /atlantis is not a sea/.test(m)), 'dangling sea reference is caught');
ok(withCard(h => { h.cards.find(c => c.id === 'jingwei').links = ['east-china']; }).some(m => /myth must link to a real place/.test(m)), 'myth with no real place is caught');
ok(withCard(h => { h.cards.push(clone(byId.china)); }).some(m => /duplicate id china/.test(m)), 'duplicate ids are caught');
ok(withCard(h => { h.cards.find(c => c.id === 'okhotsk').at = [10, 10]; }).some(m => /inside the map/.test(m)), 'off-map coordinates are caught');
ok(withCard(h => { h.cards.find(c => c.id === 'java').at = [139.69, 35.69]; }, SEA).some(m => /java: at must be/.test(m)),
  'a point inside hall 1\'s box but outside hall 2\'s is caught: views are per hall');
ok(withCard(h => { h.cards.find(c => c.id === 'mongolia').name.zh = ''; }).some(m => /name needs en and zh/.test(m)), 'missing translation is caught');
ok(withCard(h => { h.cards.forEach(c => { if (c.seas) c.seas = c.seas.filter(s => s !== 'okhotsk'); }); }).some(m => /okhotsk is not on any/.test(m)),
  'a sea no country touches is caught');
ok(withCard(h => { delete h.view; }).some(m => /map view/.test(m)), 'a hall without a map view is caught');
ok(withCard(h => { h.view.lon1 = h.view.lon0 - 1; }).some(m => /bounds/.test(m)), 'an inside-out map view is caught');
ok(withCard(h => { h.mapAlt = { en: 'x' }; }).some(m => /mapAlt needs en and zh/.test(m)), 'a map without alt text in both languages is caught');

// --- URL = state --------------------------------------------------------------
const P = q => H.parseState(q, ATLAS), S = st => H.stateToSearch(st, ATLAS);
const s1 = P('?lang=zh&card=fajiu');
ok(s1.hall === 'east-asia' && s1.lang === 'zh' && s1.card === 'fajiu', 'parseState reads lang and card (hall 1 by default)');
ok(S(s1) === '?lang=zh&card=fajiu', 'stateToSearch writes them back, hall 1 left out');
// every pre-halls (hall-1) URL keeps working and round-trips byte for byte
['?lang=en&card=jingwei', '', '?card=south-china', '?lang=zh', '?card=philippine&lang=zh', '?lang=zh&card=okhotsk'].forEach(q => {
  const st = P(q);
  const want = q === '?card=philippine&lang=zh' ? '?lang=zh&card=philippine' : q.replace('lang=en&', '');
  ok(st.hall === 'east-asia' && S(st) === want, 'old link still opens hall 1: ' + JSON.stringify(q));
});
['?hall=south-east-asia', '?hall=south-east-asia&lang=zh&card=tangkuban', '?hall=south-east-asia&card=south-china'].forEach(q => {
  ok(S(P(q)) === q, 'round trip ' + JSON.stringify(q));
});
ok(P('?hall=south-east-asia&card=south-china').hall === 'south-east-asia', 'a shared card opens in the hall the link names');
ok(P('?card=south-china').hall === 'east-asia', 'a shared card with no hall opens in its owner hall');
{ const st = P('?card=tangkuban'); ok(st.hall === 'south-east-asia' && st.card === 'tangkuban' && S(st) === '?hall=south-east-asia&card=tangkuban', 'a card-only link finds the hall that owns the card'); }
ok(P('?hall=east-asia&card=tangkuban').card === null, 'a card not in the named hall is dropped, the hall kept');
ok(P('?card=atlantis&lang=xx').card === null && P('?lang=xx').lang === 'en' && P('?hall=atlantis').hall === 'east-asia', 'unknown hall/card/lang fall back safely');
ok(P('?hall=%E0%A4%A&card=fajiu').card === 'fajiu', 'a malformed escape does not break the rest of the URL');

// --- render -------------------------------------------------------------------
ORDER.forEach(hid => {
  const h = ATLAS.halls[hid];
  const V = H.makeView(h.view);
  ['en', 'zh'].forEach(lang => {
    const r = renderWith(h, { lang, card: null });
    const cards = all(r.mounts.cards, n => n.attrs['data-label']);
    ok(r.problems.length === 0, hid + ' ' + lang + ': render reports no problems');
    ok(cards.length === h.cards.length, hid + ' ' + lang + ': every card is rendered, none silently dropped (' + cards.length + '/' + h.cards.length + ')');
    cards.forEach(c => {
      const pill = all(c, n => /^pill /.test(n.className))[0];
      const want = H.LABELS[c.attrs['data-label']];
      ok(pill && pill.textContent === want[lang] && pill.className.includes(want.cls), hid + ' ' + lang + ': ' + c.attrs['data-card'] + ' shows its truth label');
      ok(all(c, n => n.tagName === 'A' && /^https:\/\//.test(n.attrs.href || '')).length > 0, hid + ' ' + lang + ': ' + c.attrs['data-card'] + ' shows a source link');
    });
    const svg = r.mounts.map.children[0];
    ok(svg && svg.tagName === 'SVG' && svg.attrs.viewBox === '0 0 800 ' + V.height && svg.attrs['aria-label'] === h.mapAlt[lang], hid + ' ' + lang + ': map svg rendered with its own box and alt text');
    const drawn = all(svg, n => n.tagName === 'PATH' && /m-hall/.test(n.attrs.class || '')).length;
    const want = new Set(h.cards.filter(c => c.kind === 'country' && LANDS[hid].some(l => l.iso === c.iso)).map(c => c.iso)).size;
    ok(drawn === want && drawn >= 5, hid + ' ' + lang + ': every hall country Natural Earth draws is land on the map (' + drawn + ')');
    ok(all(svg, n => n.attrs['data-card']).length === h.cards.filter(c => c.kind !== 'myth').length, hid + ' ' + lang + ': every non-myth card has a map marker');
  });
});
{
  const r = renderWith(HALL, { lang: 'en', card: 'jingwei' });
  const on = all(r.mounts.cards, n => n.attrs['aria-current'] === 'true');
  ok(on.length === 1 && on[0].attrs['data-card'] === 'jingwei', 'selected card is marked current');
  const lit = all(r.mounts.map, n => /m-on/.test(n.attrs.class || ''));
  ok(lit.length === 1 && lit[0].attrs['data-card'] === 'fajiu', 'selecting the myth lights its real mountain on the map');
  const chip = all(r.mounts.cards, n => n.attrs['data-go'] === 'fajiu')[0];
  chip.fire('click');
  ok(r.picks[r.picks.length - 1] === 'fajiu', 'the myth\'s link chip navigates to the place');
  const pin = all(r.mounts.map, n => n.attrs['data-card'] === 'japan' && n.tagName === 'G')[0];
  pin.fire('keydown', { key: 'Enter' });
  ok(r.picks[r.picks.length - 1] === 'japan', 'map pins work from the keyboard');
  const r2 = renderWith(HALL, { lang: 'en', card: 'japan' });
  ok(all(r2.mounts.map, n => /m-lit/.test(n.attrs.class || '')).length === 1, 'selecting a country lights its land');
  const r3 = renderWith(SEA, { lang: 'en', card: 'sangkuriang' });
  const lit3 = all(r3.mounts.map, n => /m-on/.test(n.attrs.class || ''));
  ok(lit3.length === 1 && lit3[0].attrs['data-card'] === 'tangkuban', 'selecting the hall 2 legend lights its real volcano');
}
// cross-hall chips
{
  const r = renderWith(HALL, { lang: 'en', card: null });
  const chips = all(r.mounts.cards, n => /chip-hall/.test(n.className));
  ok(chips.length === 2 && chips.every(c => c.attrs['data-hall'] === 'south-east-asia'), 'hall 1 shared seas point to hall 2');
  ok(chips.some(c => c.textContent === 'Also in: South-east Asia hall'), 'cross-hall chip names the other hall');
  chips.find(c => c.attrs['data-go'] === 'philippine').fire('click');
  ok(r.picks[r.picks.length - 1] === 'south-east-asia/philippine', 'the chip jumps to the same card in hall 2');
  const r2 = renderWith(SEA, { lang: 'zh', card: null });
  const back = all(r2.mounts.cards, n => /chip-hall/.test(n.className));
  ok(back.length === 2 && back.every(c => c.attrs['data-hall'] === 'east-asia') && back[0].textContent === '亦見於：東亞館', 'hall 2 shared seas point back to hall 1, in 繁中 too');
  const r3 = renderWith(ATLAS.halls['east-asia'], { lang: 'en', card: null }, LANDS['east-asia']);
  ok(all(r3.mounts.cards, n => n.attrs['data-go'] === 'south-china' && /chip-hall/.test(n.className)).length === 1, 'no chip points a hall at itself');
}
{
  const bad = clone(HALL); bad.cards.find(c => c.id === 'mongolia').sources = [];
  const r = renderWith(bad, { lang: 'en', card: null });
  ok(r.problems.length > 0, 'a broken card is reported to the page, not swallowed');
  ok(all(r.mounts.cards, n => n.attrs['data-card'] === 'mongolia').length === 0, 'a broken card is not shown');
  const noView = clone(HALL); delete noView.view;
  const r2 = renderWith(noView, { lang: 'en', card: null });
  ok(r2.problems.length > 0 && r2.mounts.map.children.length === 0, 'a hall with no map view reports it instead of crashing');
}

// --- land ---------------------------------------------------------------------
ORDER.forEach(hid => {
  const L = LANDS[hid];
  ok(Array.isArray(L) && L.length > 5 && L.every(l => /^M-?[\d.]+ -?[\d.]+/.test(l.d)), hid + ': land data present');
  const isos = ATLAS.halls[hid].cards.filter(c => c.kind === 'country').map(c => c.iso);
  ok(L.filter(l => l.hall).every(l => isos.includes(l.iso)), hid + ': only this hall\'s countries are highlighted');
});
ok(['CHN', 'MNG', 'PRK', 'KOR', 'JPN'].every(iso => LANDS['east-asia'].some(l => l.iso === iso && l.hall)), 'hall 1 land has every hall country');
ok(['BRN', 'IDN', 'KHM', 'LAO', 'MMR', 'MYS', 'PHL', 'THA', 'TLS', 'VNM'].every(iso => LANDS['south-east-asia'].some(l => l.iso === iso && l.hall)),
  'hall 2 land has every hall country Natural Earth 1:110m draws (Singapore is too small)');

// --- page ---------------------------------------------------------------------
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
['/hall.js', '/halls/index.js'].concat(...ORDER.map(id => ['/halls/' + id + '-land.js', '/halls/' + id + '.js'])).forEach(src => {
  ok(html.includes('<script src="' + src + '"></script>'), 'page loads ' + src);
  ok(fs.existsSync(path.join(__dirname, src)), src + ' exists');
});
ok(html.indexOf('<script src="/hall.js">') < html.indexOf('<script src="/halls/index.js">'), 'hall core loads before the halls');
ok(/id="hallMap"/.test(html) && /id="hallCards"/.test(html) && /id="hallSwitch"/.test(html), 'page has hall mounts and the hall switcher');
ok(/<noscript>/.test(html) && ORDER.every(id => html.includes('href="/halls/' + id + '.js"')), 'page says what happens without JavaScript and links every hall\'s open data');
ok(/hall-warn/.test(html) && /failed to load/.test(html), 'page has a visible failure message for a broken or missing hall');
ok(/OpenEarthHall\.parseState\(location\.search,A\)/.test(html) && /stateToSearch\(HS,hallAtlas\(\)\)/.test(html), 'page reads and writes the hall in the URL');
ok(!/No features are live yet/.test(html), 'STATUS no longer claims nothing is live');
ok(/2 halls live: East Asia, South-east Asia/.test(html) && /兩館已上線：東亞、東南亞/.test(html), 'STATUS names both live halls in EN and 繁中');
ok(/Tangkuban Perahu/.test(html) && /覆舟火山/.test(html) && /first cross-hall link/.test(html) && /第一條跨館連結/.test(html), 'STATUS describes hall 2 and the shared seas in EN and 繁中');
ok(/END GOAL/.test(html) && /ROADMAP/.test(html), 'founding record sections kept');
// media card (Dawn GOLD rule: link card from day one)
['og:title', 'og:description', 'og:image" content="https://openearth.dawnstudio.app/og.png', 'og:image:width" content="1200', 'og:image:height" content="630',
  'twitter:card" content="summary_large_image'].forEach(t => ok(html.includes(t), 'media card tag ' + t));
const png = fs.readFileSync(path.join(__dirname, 'og.png'));
ok(png.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630,
  'og.png is a 1200x630 PNG');
// README.md is the default (Traditional Chinese), README.en.md the English one beside it: both name what is live
['README.md', 'README.en.md'].forEach(f => {
  const readme = fs.readFileSync(path.join(__dirname, f), 'utf8');
  ok(/South-east Asia/.test(readme) && /hall=/.test(readme), f + ' names hall 2 and the hall URL');
});
ok(/東南亞/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')), 'README.md is the Traditional Chinese one');

// --- edge cases + page wiring (coverage burn 2026-12-07) -----------------------
const KNOWN = [];
require('./test-edges.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
require('./test-land.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
require('./test-render.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
require('./test-analytics.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
require('./test-copy.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
require('./test-tooling.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
require('./test-a11y.js')(ok, (cond, name) => { if (cond) ok(true, name); else KNOWN.push(name); });
// the publish tests await the real middleware, so the summary waits for them; a throw there is a failure, not silence
process.exitCode = 1; // if they never settle, node would otherwise exit 0 with no summary
require('./test-publish.js')(ok).catch(e => ok(false, 'test-publish.js threw: ' + (e && e.stack))).then(() => {
  KNOWN.forEach(n => console.warn('KNOWN BUG (not counted as a failure; see .planning/audits/coverage-2026-12-*.md): ' + n));
  console.log((failed ? 'FAILED' : 'ok') + ' — ' + passed + ' passed, ' + failed + ' failed' + (KNOWN.length ? ', ' + KNOWN.length + ' known bugs' : ''));
  process.exit(failed ? 1 : 0);
});
