// OpenEarth — coverage burn 2026-12-14: render() against invalid content, borrow rules, map labels.
// Run through test.js (`node test.js`), which passes its `ok` in. Known bugs are reported through
// `known` (prints KNOWN BUG, does not fail CI); flip them to `ok` once product code is fixed.
// render()'s contract (hall.js): "Only valid cards are shown; invalid ones are reported through
// `problems` so the page can say so instead of failing silently." index.html does not wrap render()
// in try/catch, so a throw here leaves the hall blank with no on-page warning.
'use strict';
const H = require('./hall.js');
const ORDER = require('./halls/index.js');

module.exports = function (ok, known) {
  const RAW = {}; ORDER.forEach(id => { RAW[id] = require('./halls/' + id + '.js'); });
  const ATLAS = H.resolveHalls(ORDER.map(id => RAW[id]));
  const EA = ATLAS.halls['east-asia'];
  const clone = o => JSON.parse(JSON.stringify(o));

  // minimal fake DOM, enough for render()
  function node(tag) {
    return {
      tagName: String(tag).toUpperCase(), children: [], attrs: {}, className: '', textContent: '', listeners: {},
      get firstChild() { return this.children[0]; },
      appendChild(n) { this.children.push(n); return n; },
      removeChild(n) { this.children.splice(this.children.indexOf(n), 1); return n; },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    };
  }
  const doc = { createElement: node, createElementNS: (ns, t) => node(t), createTextNode: t => { const n = node('#text'); n.textContent = t; return n; } };
  const all = (n, pred, out = []) => { if (pred(n)) out.push(n); n.children.forEach(c => all(c, pred, out)); return out; };
  function tryRender(hall, state) {
    const mounts = { map: node('div'), cards: node('div') };
    try {
      const problems = H.render(doc, mounts, hall, [], Object.assign({ hall: hall.id, lang: 'en', card: null }, state), () => {}, ATLAS.halls);
      return { mounts, problems, error: null };
    } catch (e) { return { mounts, problems: null, error: e }; }
  }
  const cardIds = m => all(m.cards, n => n.tagName === 'ARTICLE').map(n => n.attrs['data-card']);
  const pinIds = m => all(m.map, n => n.tagName === 'G').map(n => n.attrs['data-card']);

  // --- baseline: an invalid card that render() does handle -----------------------
  {
    const h = clone(EA); h.cards.find(c => c.id === 'japan').sources[0].url = 'http://x.com/';
    const r = tryRender(h);
    ok(!r.error && r.problems.some(m => /card japan: .*https url/.test(m)), 'render: a card with a bad source is reported in problems');
    ok(!cardIds(r.mounts).includes('japan') && cardIds(r.mounts).includes('china'), 'render: the bad card is hidden, the rest of the hall still renders');
    // KNOWN BUG 7: renderMap draws every country/place pin without checking cardProblems, so a pin
    // for a hidden card is still on the map and selecting it opens no card.
    known(!pinIds(r.mounts).includes('japan'), 'render: a card hidden for failing its checks still has a pin on the map (renderMap skips cardProblems)');
  }

  // --- invalid content that makes render() throw -----------------------------------
  {
    const h = clone(EA); h.cards.push(null);
    const r = tryRender(h);
    // KNOWN BUG 4
    known(!r.error && r.problems.some(m => /not an object/.test(m)),
      'render: a null card is reported, not thrown (renderMap reads c.kind on every card: ' + (r.error ? r.error.message : 'ok') + ')');
  }
  {
    const h = clone(EA); delete h.cards.find(c => c.id === 'japan').at;
    const r = tryRender(h);
    // KNOWN BUG 5
    known(!r.error && r.problems.some(m => /card japan: at must be/.test(m)),
      'render: a country with no coordinate is reported, not thrown (renderMap projects c.at unchecked: ' + (r.error ? r.error.message : 'ok') + ')');
  }
  {
    // jingwei (valid) links to fajiu; fajiu loses its name, so it is invalid and hidden,
    // but jingwei's chip still reads byId.fajiu.name.
    const h = clone(EA); delete h.cards.find(c => c.id === 'fajiu').name;
    const r = tryRender(h);
    ok(H.hallProblems(h).some(m => /card fajiu: name needs en and zh/.test(m)), 'hallProblems: a nameless linked card is caught');
    // KNOWN BUG 6
    known(!r.error && !cardIds(r.mounts).includes('fajiu'),
      'render: a valid card linking to an invalid one does not crash the hall (chip reads byId[id].name: ' + (r.error ? r.error.message : 'ok') + ')');
  }

  // --- map labels --------------------------------------------------------------------
  {
    const h = clone(EA); const j = h.cards.find(c => c.id === 'japan'); j.mapLabel = 'left';
    const r = tryRender(h);
    const g = all(r.mounts.map, n => n.tagName === 'G' && n.attrs['data-card'] === 'japan')[0];
    const t = g.children.find(n => n.tagName === 'TEXT'), dot = g.children.find(n => n.tagName === 'CIRCLE');
    ok(t.attrs['text-anchor'] === 'end' && Math.abs(Number(t.attrs.x) - (Number(dot.attrs.cx) - 9)) < 0.11, 'renderMap: mapLabel left puts the label left of the pin, anchored at its end');
    const mong = all(r.mounts.map, n => n.tagName === 'G' && n.attrs['data-card'] === 'mongolia')[0].children.find(n => n.tagName === 'TEXT');
    ok(mong.attrs['text-anchor'] === 'start', 'renderMap: labels sit right of the pin by default');
    ok(t.textContent === 'Tokyo', 'renderMap: a pin shows the short name when there is one');
    const zh = tryRender(h, { lang: 'zh' });
    const tz = all(zh.mounts.map, n => n.tagName === 'G' && n.attrs['data-card'] === 'japan')[0].children.find(n => n.tagName === 'TEXT');
    ok(tz.textContent === '東京', 'renderMap: the short name follows the language');
  }
  {
    // `short` is not validated: a short name in one language only passes the checks.
    const h = clone(EA); h.cards.find(c => c.id === 'japan').short = { en: 'Tokyo' };
    const probs = H.hallProblems(h);
    const r = tryRender(h, { lang: 'zh' });
    const t = all(r.mounts.map, n => n.tagName === 'G' && n.attrs['data-card'] === 'japan')[0].children.find(n => n.tagName === 'TEXT');
    // KNOWN BUG 8
    known(probs.some(m => /japan: short/.test(m)) || (typeof t.textContent === 'string' && t.textContent !== ''),
      'hallProblems: a short name missing its zh is caught (today it passes and the 中文 map label is set to undefined, which a browser shows as the word "undefined")');
  }
  // shipped data guard for the unvalidated optional fields
  ORDER.forEach(hid => RAW[hid].cards.forEach(c => {
    if (!c || c.borrow) return;
    if (c.short !== undefined) ok(c.short && typeof c.short.en === 'string' && c.short.en.trim() && typeof c.short.zh === 'string' && c.short.zh.trim(), hid + '/' + c.id + ': short name has en and zh');
    if (c.mapLabel !== undefined) ok(c.mapLabel === 'left', hid + '/' + c.id + ': mapLabel is "left" or absent');
  }));

  // --- borrow: the owner keeps the facts --------------------------------------------
  {
    const raws = ORDER.map(id => clone(RAW[id]));
    const sea = raws[1].cards.find(c => c.borrow);
    sea.body = { en: 'Forged', zh: '偽' }; sea.label = 'legend'; sea.sources = [{ title: 'x', url: 'https://example.com/' }];
    const r = H.resolveHalls(raws);
    const b = r.halls[raws[1].id].cards.find(c => c.id === sea.id);
    const own = r.halls[sea.borrow].cards.find(c => c.id === sea.id);
    ok(b.body.en === own.body.en && b.label === own.label && b.sources[0].url === own.sources[0].url, 'resolveHalls: a borrower cannot override body, label or sources');
  }
  {
    const raws = ORDER.map(id => clone(RAW[id]));
    const sea = raws[1].cards.find(c => c.borrow);
    sea.at = [0, 0];
    const p = H.atlasProblems(H.resolveHalls(raws));
    ok(p.some(m => m.startsWith(raws[1].id + ': card ' + sea.id + ': at must be')), 'atlasProblems: a borrowed label moved outside the borrower\'s map is caught');
  }
  {
    const raws = ORDER.map(id => clone(RAW[id]));
    raws[1].cards.find(c => c.borrow).borrow = raws[1].id;
    const p = H.atlasProblems(H.resolveHalls(raws));
    ok(p.some(m => /borrow: /.test(m)), 'atlasProblems: a hall borrowing from itself is caught');
  }
};
