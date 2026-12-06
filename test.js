// OpenEarth seam tests — `node test.js`. Fails (exit 1) if any rule breaks:
// truth labels, sources, cross-references, the myth↔place link, URL = state,
// the rendered hall (no silent drops), the map, the media card, and the page wiring.
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('./hall.js');
const HALL = require('./halls/east-asia.js');
const LAND = require('./halls/east-asia-land.js');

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
function renderWith(hall, state) {
  const mounts = { map: node('div'), cards: node('div') };
  const picks = [];
  const problems = H.render(doc, mounts, hall, LAND, state, (id) => picks.push(id));
  return { mounts, problems, picks };
}

// --- the shipped hall ---------------------------------------------------------
const probs = H.hallProblems(HALL);
ok(probs.length === 0, 'shipped hall has no problems: ' + probs.join('; '));
ok(/^\d{4}-\d{2}-\d{2}$/.test(HALL.updated), 'hall has an updated date');
const kinds = k => HALL.cards.filter(c => c.kind === k).map(c => c.id).sort().join(',');
ok(kinds('country') === 'china,hong-kong,japan,macao,mongolia,north-korea,south-korea',
  'countries/regions are exactly the UN M49 Eastern Asia list: ' + kinds('country'));
ok(HALL.cards.filter(c => c.kind === 'sea').length >= 5, 'hall has its seas');
const jingwei = HALL.cards.find(c => c.id === 'jingwei');
ok(jingwei && jingwei.label === 'legend', 'the myth wears Legend, never Fact');
ok(jingwei && /漳水出焉/.test(jingwei.body.zh) && /發鳩之山/.test(jingwei.body.zh), 'myth quotes the classic text it claims');
const fajiu = HALL.cards.find(c => c.id === 'fajiu');
ok(fajiu && fajiu.label === 'fact' && fajiu.links.includes('jingwei'), 'the real place is Fact and links back to the myth');
HALL.cards.filter(c => c.kind === 'country').forEach(c => ok(/^[A-Z]{3}$/.test(c.iso || ''), c.id + ' has an ISO code'));
HALL.cards.forEach(c => c.sources.forEach(s => ok(!/example|localhost/.test(s.url), c.id + ' source is real: ' + s.url)));

// --- the rules bite -----------------------------------------------------------
const byId = {}; HALL.cards.forEach(c => { byId[c.id] = c; });
function withCard(mut) { const h = clone(HALL); mut(h); return H.hallProblems(h); }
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
ok(withCard(h => { h.cards.find(c => c.id === 'mongolia').name.zh = ''; }).some(m => /name needs en and zh/.test(m)), 'missing translation is caught');
ok(withCard(h => { h.cards.forEach(c => { if (c.seas) c.seas = c.seas.filter(s => s !== 'okhotsk'); }); }).some(m => /okhotsk is not on any/.test(m)),
  'a sea no country touches is caught');

// --- URL = state --------------------------------------------------------------
const s1 = H.parseState('?lang=zh&card=fajiu', HALL);
ok(s1.lang === 'zh' && s1.card === 'fajiu', 'parseState reads lang and card');
ok(H.stateToSearch(s1) === '?lang=zh&card=fajiu', 'stateToSearch writes them back');
['?lang=en&card=jingwei', '', '?card=south-china', '?lang=zh'].forEach(q => {
  ok(H.stateToSearch(H.parseState(q, HALL)) === q.replace('lang=en&', ''), 'round trip ' + JSON.stringify(q));
});
ok(H.parseState('?card=atlantis&lang=xx', HALL).card === null && H.parseState('?lang=xx', HALL).lang === 'en', 'unknown card/lang fall back safely');

// --- render -------------------------------------------------------------------
['en', 'zh'].forEach(lang => {
  const r = renderWith(HALL, { lang, card: null });
  const cards = all(r.mounts.cards, n => n.attrs['data-label']);
  ok(r.problems.length === 0, lang + ': render reports no problems');
  ok(cards.length === HALL.cards.length, lang + ': every card is rendered, none silently dropped (' + cards.length + '/' + HALL.cards.length + ')');
  cards.forEach(c => {
    const pill = all(c, n => /^pill /.test(n.className))[0];
    const want = H.LABELS[c.attrs['data-label']];
    ok(pill && pill.textContent === want[lang] && pill.className.includes(want.cls), lang + ': ' + c.attrs['data-card'] + ' shows its truth label');
    ok(all(c, n => n.tagName === 'A' && /^https:\/\//.test(n.attrs.href || '')).length > 0, lang + ': ' + c.attrs['data-card'] + ' shows a source link');
  });
  const svg = r.mounts.map.children[0];
  ok(svg && svg.tagName === 'SVG' && svg.attrs.viewBox === '0 0 800 ' + H.VIEW.height, lang + ': map svg rendered');
  ok(all(svg, n => n.tagName === 'PATH' && /m-hall/.test(n.attrs.class || '')).length === 5, lang + ': the five hall countries are drawn as land');
  ok(all(svg, n => n.attrs['data-card']).length === HALL.cards.filter(c => c.kind !== 'myth').length, lang + ': every non-myth card has a map marker');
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
}
{
  const bad = clone(HALL); bad.cards.find(c => c.id === 'mongolia').sources = [];
  const r = renderWith(bad, { lang: 'en', card: null });
  ok(r.problems.length > 0, 'a broken card is reported to the page, not swallowed');
  ok(all(r.mounts.cards, n => n.attrs['data-card'] === 'mongolia').length === 0, 'a broken card is not shown');
}

// --- land ---------------------------------------------------------------------
ok(Array.isArray(LAND) && LAND.length > 5, 'land data present');
ok(['CHN', 'MNG', 'PRK', 'KOR', 'JPN'].every(iso => LAND.some(l => l.iso === iso && l.hall && /^M[\d.]+ [\d.-]+/.test(l.d))), 'land has every hall country');

// --- page ---------------------------------------------------------------------
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
['/hall.js', '/halls/east-asia-land.js', '/halls/east-asia.js'].forEach(src => {
  ok(html.includes('<script src="' + src + '"></script>'), 'page loads ' + src);
  ok(fs.existsSync(path.join(__dirname, src)), src + ' exists');
});
ok(/id="hallMap"/.test(html) && /id="hallCards"/.test(html), 'page has hall mounts');
ok(/<noscript>/.test(html), 'page says what happens without JavaScript');
ok(/hall-warn/.test(html), 'page has a visible failure message for a broken hall');
ok(!/No features are live yet/.test(html), 'STATUS no longer claims nothing is live');
ok(/first hall live: East Asia/.test(html) && /第一館已上線：東亞/.test(html), 'STATUS names the live hall in EN and 繁中');
ok(/END GOAL/.test(html) && /ROADMAP/.test(html), 'founding record sections kept');
// media card (Dawn GOLD rule: link card from day one)
['og:title', 'og:description', 'og:image" content="https://openearth.dawnstudio.app/og.png', 'og:image:width" content="1200', 'og:image:height" content="630',
  'twitter:card" content="summary_large_image'].forEach(t => ok(html.includes(t), 'media card tag ' + t));
const png = fs.readFileSync(path.join(__dirname, 'og.png'));
ok(png.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630,
  'og.png is a 1200x630 PNG');

console.log((failed ? 'FAILED' : 'ok') + ' — ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
