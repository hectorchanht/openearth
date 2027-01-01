// OpenEarth — coverage burn 2026-12-07: edge cases of hall.js and the page wiring in index.html.
// Run through test.js (`node test.js`), which passes its `ok` in. Known bugs found here are reported
// through `known` instead of `ok`, so CI stays green until product code is fixed; flip them to `ok` then.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const H = require('./hall.js');
const ORDER = require('./halls/index.js');

module.exports = function (ok, known) {
  const RAW = {}; ORDER.forEach(id => { RAW[id] = require('./halls/' + id + '.js'); });
  const ATLAS = H.resolveHalls(ORDER.map(id => RAW[id]));
  const EA = ATLAS.halls['east-asia'];
  const clone = o => JSON.parse(JSON.stringify(o));

  // --- projection ---------------------------------------------------------------
  {
    const v = { lon0: 100, lon1: 140, lat0: 10, lat1: 50, latRef: 0 };
    const V = H.makeView(v);
    ok(V.width === 800 && V.pxLon === 20 && Math.abs(V.pxLat - 20) < 1e-9 && V.height === 800, 'makeView: default width 800, square pixels at the equator');
    ok(H.makeView(Object.assign({ width: 400 }, v)).pxLon === 10, 'makeView: honours an explicit width');
    const tl = H.project(v, 100, 50), br = H.project(v, 140, 10);
    ok(tl[0] === 0 && tl[1] === 0 && br[0] === 800 && br[1] === 800, 'project: corners of the view map to the corners of the svg');
    const V60 = H.makeView({ lon0: 0, lon1: 10, lat0: 0, lat1: 10, latRef: 60 });
    ok(Math.abs(V60.pxLat / V60.pxLon - 2) < 1e-9, 'makeView: latitude stretched by 1/cos(latRef)');
  }

  // --- card rules not yet covered ---------------------------------------------
  const card = () => clone(EA.cards.find(c => c.id === 'japan'));
  const view = H.makeView(EA.view);
  const byId = {}; EA.cards.forEach(c => { byId[c.id] = c; });
  ok(H.cardProblems(null)[0] === 'not an object', 'cardProblems: null card is reported, not thrown');
  ok(H.cardProblems(card(), byId, view).length === 0, 'cardProblems: a shipped card is clean');
  ok(H.cardProblems(Object.assign(card(), { id: 'Japan' }), byId, view).some(m => /slug/.test(m)), 'cardProblems: upper-case id caught');
  ok(H.cardProblems(Object.assign(card(), { id: 'a'.repeat(33) }), byId, view).some(m => /slug/.test(m)), 'cardProblems: id longer than 32 caught');
  ok(H.cardProblems(Object.assign(card(), { kind: 'planet' }), byId, view).some(m => /kind must be/.test(m)), 'cardProblems: unknown kind caught');
  ok(H.cardProblems(Object.assign(card(), { label: 'rumour' }), byId, view).some(m => /label must be fact or legend/.test(m)), 'cardProblems: unknown label caught');
  { const c = card(); c.sources[0].title = ' '; ok(H.cardProblems(c, byId, view).some(m => /needs a title/.test(m)), 'cardProblems: blank source title caught'); }
  { const c = card(); c.sources[0].url = 'https://localhost'; ok(H.cardProblems(c, byId, view).some(m => /https url/.test(m)), 'cardProblems: source url without a real host caught'); }
  { const c = card(); c.sources.push(null); ok(H.cardProblems(c, byId, view).some(m => new RegExp('source ' + (c.sources.length - 1) + ' needs').test(m)), 'cardProblems: null source caught, not thrown'); }
  ok(H.cardProblems(Object.assign(card(), { at: [130] }), byId, view).some(m => /inside the map/.test(m)), 'cardProblems: one-number coordinate caught');
  ok(H.cardProblems(Object.assign(card(), { at: ['130', '35'] }), byId, view).some(m => /inside the map/.test(m)), 'cardProblems: string coordinates caught');
  { const m = clone(byId.jingwei); delete m.at; ok(H.cardProblems(m, byId, view).length === 0, 'cardProblems: a myth needs no coordinate of its own'); }
  ok(H.cardProblems({ borrow: 'east-asia', id: 'x' })[0].startsWith('borrow:'), 'cardProblems: an unresolved borrow is reported as such');
  ok(H.cardProblems(Object.assign(card(), { seas: ['china'] }), byId, view).some(m => /china is not a sea/.test(m)), 'cardProblems: a country listed as a sea caught');
  ok(H.cardProblems(Object.assign(card(), { links: ['atlantis'] }), byId, view).some(m => /atlantis is not a card/.test(m)), 'cardProblems: dangling link caught');
  // KNOWN BUG 2: links/seas are looked up on a plain object, so prototype keys pass as cards.
  known(H.cardProblems(Object.assign(card(), { links: ['toString'] }), byId, view).some(m => /toString is not a card/.test(m)),
    'cardProblems: a link to "toString" is not a card (byId is a plain object; prototype keys pass validation and render as an empty chip)');

  // --- hall rules not yet covered ----------------------------------------------
  ok(H.hallProblems(null)[0] === 'not an object', 'hallProblems: null hall reported');
  ok(H.hallProblems(Object.assign(clone(EA), { id: 'East Asia' })).some(m => /hall id/.test(m)), 'hallProblems: bad hall id caught');
  ok(H.hallProblems(Object.assign(clone(EA), { cards: 'x' })).some(m => /cards must be an array/.test(m)), 'hallProblems: non-array cards caught');
  ok(H.hallProblems(Object.assign(clone(EA), { view: Object.assign(clone(EA.view), { lat1: 90 }) })).some(m => /bounds/.test(m)), 'hallProblems: a view past the poles caught');
  ok(H.hallProblems(Object.assign(clone(EA), { view: Object.assign(clone(EA.view), { latRef: NaN }) })).some(m => /latRef/.test(m)), 'hallProblems: NaN in the view caught');
  { const h = clone(EA); h.cards = h.cards.filter(c => c.kind !== 'myth'); ok(H.hallProblems(h).some(m => /at least one myth/.test(m)), 'hallProblems: a hall with no myth caught'); }
  { const h = clone(EA); h.cards.push(null); ok(H.hallProblems(h).some(m => /not an object/.test(m)), 'hallProblems: a null card is reported, not thrown'); }

  // --- atlas edges --------------------------------------------------------------
  ok(H.atlasProblems(null)[0] === 'no halls' && H.atlasProblems(H.resolveHalls([]))[0] === 'no halls', 'atlasProblems: empty atlas says so');
  { const r = H.resolveHalls([RAW['east-asia'], RAW['east-asia'], null, { id: 7 }]); ok(r.order.length === 1 && r.order[0] === 'east-asia', 'resolveHalls: duplicate, null and id-less halls are dropped, first wins'); }
  {
    const extra = { id: 'pacific', cards: [{ borrow: 'east-asia', id: 'philippine', at: [140, 20] }] };
    const r = H.resolveHalls([RAW['east-asia'], RAW['south-east-asia'], extra]);
    const own = r.halls['east-asia'].cards.find(c => c.id === 'philippine');
    ok(own.alsoIn.join(',') === 'south-east-asia,pacific', 'resolveHalls: owner lists every borrowing hall in order');
    ok(r.halls.pacific.cards[0].home === 'east-asia' && r.halls.pacific.cards[0].at[0] === 140, 'resolveHalls: each borrower keeps its own label position');
    const bb = { id: 'x', cards: [{ borrow: 'south-east-asia', id: 'south-china' }] };
    const r2 = H.resolveHalls([RAW['east-asia'], RAW['south-east-asia'], bb]);
    ok(r2.halls.x.cards[0].borrow === 'south-east-asia', 'resolveHalls: borrowing a borrowed card does not chain (must borrow from the owner)');
  }
  // KNOWN BUG 3: atlasProblems throws on a hall whose cards is a non-array truthy value.
  { let threw = false; try { H.atlasProblems({ order: ['x'], halls: { x: { id: 'x', cards: 'bad' } } }); } catch (e) { threw = true; }
    known(!threw, 'atlasProblems: a hall with cards: "bad" is reported, not thrown ((h.cards || []).forEach is not a function)'); }

  // --- URL = state edges --------------------------------------------------------
  const P = q => H.parseState(q, ATLAS), S = st => H.stateToSearch(st, ATLAS);
  ok(P(null).hall === 'east-asia' && P(undefined).card === null, 'parseState: missing search gives the default view');
  ok(P('lang=zh').lang === 'zh', 'parseState: a search without "?" still parses');
  ok(P('?card&lang=zh').card === null && P('?card&lang=zh').lang === 'zh', 'parseState: a key with no value is ignored safely');
  ok(P('?hall=south%2Deast%2Dasia').hall === 'south-east-asia', 'parseState: percent-encoded values decode');
  ok(P('?lang=zh&lang=en').lang === 'en', 'parseState: the last repeated key wins');
  ok(H.parseState('?card=fajiu', { order: [], halls: {} }).hall === null, 'parseState: an atlas with no halls gives no hall, no throw');
  ok(S({ hall: 'east-asia', lang: 'en', card: null }) === '', 'stateToSearch: the default view is the bare URL');
  ok(H.stateToSearch({ hall: 'a b', lang: 'en', card: 'c&d' }, null) === '?hall=a%20b&card=c%26d', 'stateToSearch: values are URL-encoded, no atlas means no default hall');
  // KNOWN BUG 1: card lookup uses a plain object, so prototype names are accepted as cards.
  known(P('?card=constructor').card === null, 'parseState: ?card=constructor falls back to no card (accepted today; the junk card id is written back into the URL)');
  known(P('?hall=south-east-asia&card=__proto__').card === null, 'parseState: ?card=__proto__ falls back to no card');

  // --- render edges -------------------------------------------------------------
  {
    const node = tag => ({ tagName: String(tag).toUpperCase(), children: [], attrs: {}, className: '', listeners: {}, _text: '',
      get firstChild() { return this.children[0] || null; },
      get textContent() { return this._text + this.children.map(c => c.textContent).join(''); },
      set textContent(v) { this._text = String(v); this.children = []; },
      set id(v) { this.attrs.id = v; }, get id() { return this.attrs.id; },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); },
      appendChild(c) { this.children.push(c); return c; }, removeChild(c) { this.children.splice(this.children.indexOf(c), 1); return c; },
      addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
      fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, preventDefault() {} }, ev))); } });
    const doc = { createElement: node, createElementNS: (ns, t) => node(t), createTextNode: t => { const n = node('#text'); n._text = t; return n; } };
    const all = (n, pred, out = []) => { if (pred(n)) out.push(n); n.children.forEach(c => all(c, pred, out)); return out; };
    const mounts = { map: node('div'), cards: node('div') }, picks = [];
    const LAND = require('./halls/east-asia-land.js');
    const go = (st, h) => H.render(doc, mounts, h || EA, LAND, Object.assign({ hall: 'east-asia', lang: 'en', card: null }, st), (id, s, hid) => picks.push([id, !!s, hid]), ATLAS.halls);
    go({});
    const nCards = all(mounts.cards, n => n.tagName === 'ARTICLE').length;
    go({});
    ok(all(mounts.cards, n => n.tagName === 'ARTICLE').length === nCards && mounts.map.children.length === 1, 'render: re-render replaces, never duplicates');
    const art = all(mounts.cards, n => n.attrs['data-card'] === 'japan')[0];
    art.fire('click');
    ok(picks.length && picks[picks.length - 1][0] === 'japan' && picks[picks.length - 1][1] === false, 'render: clicking a card selects it without scrolling');
    const before = picks.length;
    art.fire('click', { target: { tagName: 'A' } });
    art.fire('click', { target: { tagName: 'BUTTON' } });
    ok(picks.length === before, 'render: clicking a source link or chip inside a card does not also select the card');
    const pin = all(mounts.map, n => n.tagName === 'G' && n.attrs['data-card'] === 'japan')[0];
    pin.fire('keydown', { key: ' ' }); pin.fire('keydown', { key: 'a' });
    ok(picks.length === before + 1, 'render: Space selects a pin, other keys do not');
    const sea = all(mounts.map, n => n.tagName === 'TEXT' && n.attrs['data-card'] === 'okhotsk')[0];
    sea.fire('click');
    ok(picks[picks.length - 1][0] === 'okhotsk', 'render: sea labels on the map are clickable');
    const fajiuPin = all(mounts.map, n => n.tagName === 'G' && n.attrs['data-card'] === 'fajiu')[0];
    ok(fajiuPin && fajiuPin.children[0].tagName === 'PATH' && /Z$/.test(fajiuPin.children[0].attrs.d), 'render: a place pin is a diamond, not a dot');
    const coord = all(all(mounts.cards, n => n.attrs['data-card'] === 'japan')[0], n => n.className === 'coord')[0];
    ok(coord && /^ [·≈] \d+\.\d{2}°N \d+\.\d{2}°E$/.test(coord.textContent), 'render: a card shows its coordinate as N/E: ' + (coord && coord.textContent));
    ok(all(all(mounts.cards, n => n.attrs['data-card'] === 'okhotsk')[0], n => n.className === 'coord').length === 0, 'render: a sea card shows no point coordinate');
    // southern / western hemispheres, and ≈ for approximate places
    const h = clone(EA); h.view = { lon0: -20, lon1: 20, lat0: -20, lat1: 20, latRef: 0 };
    h.cards.forEach(c => { if (c.at) c.at = [-1.5, -2.25]; });
    h.cards.find(c => c.id === 'fajiu').approx = true;
    go({}, h);
    const c2 = all(all(mounts.cards, n => n.attrs['data-card'] === 'japan')[0], n => n.className === 'coord')[0];
    const c3 = all(all(mounts.cards, n => n.attrs['data-card'] === 'fajiu')[0], n => n.className === 'coord')[0];
    ok(c2 && c2.textContent === ' · 2.25°S 1.50°W', 'render: southern/western coordinates read S and W');
    ok(c3 && c3.textContent.startsWith(' ≈ '), 'render: an approximate place is marked ≈');
    ok(H.render(doc, mounts, null, LAND, { lang: 'en' }, () => {}).length > 0 && mounts.cards.children.length === 0, 'render: a missing hall clears the mounts and reports, no throw');
    ok(H.markerFor(null, byId) === null, 'markerFor: no card, no marker');
    ok(H.markerFor({ kind: 'myth', links: ['japan'] }, byId) === null, 'markerFor: a myth with no place lights nothing');
  }

  // --- page wiring: run the real index.html script against a fake DOM ------------
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /function hallRender/.test(s));
  ok(!!inline && srcs.length >= 2, 'page: hall script found');
  function boot(search, opts = {}) {
    const byIdx = {}; const replaced = []; const scrolls = [];
    function node(tag) {
      const n = { tagName: String(tag).toUpperCase(), children: [], attrs: {}, className: '', listeners: {}, _text: '', dataset: {}, parent: null,
        get firstChild() { return this.children[0] || null; },
        get textContent() { return this._text + this.children.map(c => c.textContent).join(''); },
        set textContent(v) { this._text = String(v); this.children = []; },
        set innerHTML(v) { this._text = ''; this.children = []; },
        set id(v) { this.attrs.id = v; }, get id() { return this.attrs.id; },
        setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); },
        getAttribute(k) { return this.attrs[k]; },
        appendChild(c) { c.parent = this; this.children.push(c); return c; },
        prepend(c) { c.parent = this; this.children.unshift(c); return c; },
        removeChild(c) { this.children.splice(this.children.indexOf(c), 1); return c; },
        addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
        fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, preventDefault() {} }, ev))); },
        scrollIntoView(o) { scrolls.push([this.attrs.id, o]); } };
      return n;
    }
    ['hallCards', 'hallMap', 'hallSwitch', 'b-en', 'b-zh'].forEach(id => { byIdx[id] = node(id === 'b-en' || id === 'b-zh' ? 'button' : 'div'); byIdx[id].attrs.id = id; });
    const dataH = ['title', 'intro', 'scope'].map(k => { const n = node('p'); n.dataset.h = k; return n; });
    const dataI = ['k5', 'k7'].map(k => { const n = node('p'); n.dataset.i = k; return n; });
    const find = (n, id) => n.attrs.id === id ? n : n.children.reduce((a, c) => a || find(c, id), null);
    const document = {
      documentElement: { lang: 'en' },
      createElement: node, createElementNS: (ns, t) => node(t), createTextNode: t => { const n = node('#text'); n._text = t; return n; },
      getElementById: id => byIdx[id] || find(byIdx.hallCards, id),
      querySelectorAll: sel => sel === '[data-h]' ? dataH : sel === '[data-i]' ? dataI : []
    };
    const errors = [];
    const ctx = { document, location: { search, pathname: '/', hash: '' },
      history: { replaceState: (a, b, url) => replaced.push(url) },
      matchMedia: () => ({ matches: false }), console: { error: (...a) => errors.push(a), log() {} } };
    ctx.window = ctx; ctx.self = ctx;
    vm.createContext(ctx);
    srcs.filter(s => /^\/(hall|halls\/)/.test(s)).filter(s => !(opts.skip || []).includes(s))
      .forEach(s => vm.runInContext(fs.readFileSync(path.join(__dirname, s), 'utf8'), ctx, { filename: s }));
    vm.runInContext(inline, ctx, { filename: 'index.html' });
    const all = (n, pred, out = []) => { if (pred(n)) out.push(n); n.children.forEach(c => all(c, pred, out)); return out; };
    const q = pred => all(byIdx.hallCards, pred);
    return { ctx, byIdx, replaced, scrolls, errors, dataH, document, q, last: () => replaced[replaced.length - 1],
      HS: () => vm.runInContext('HS', ctx), sw: () => all(byIdx.hallSwitch, n => n.tagName === 'BUTTON') };
  }
  {
    const p = boot('?lang=zh&card=fajiu');
    ok(p.HS().hall === 'east-asia' && p.HS().lang === 'zh' && p.HS().card === 'fajiu', 'page: an old link boots hall 1 in 繁中 on its card');
    ok(p.last() === '/?lang=zh&card=fajiu', 'page: the URL is kept as given: ' + p.last());
    ok(p.document.documentElement.lang === 'zh-Hant' && p.byIdx['b-zh'].attrs['aria-pressed'] === 'true', 'page: html lang and the language button follow');
    ok(p.q(n => n.attrs['aria-current'] === 'true').map(n => n.attrs['data-card']).join() === 'fajiu', 'page: the linked card is the current one');
    ok(p.scrolls.some(s => s[0] === 'card-fajiu'), 'page: the linked card is scrolled into view on load');
    ok(p.dataH[0].textContent === EA.title.zh, 'page: hall title text comes from the hall, in 繁中');
    ok(p.q(n => n.className === 'hall-warn').length === 0 && p.errors.length === 0, 'page: a healthy load shows no warning');
    ok(p.sw().length === ORDER.length && p.sw()[0].attrs['aria-pressed'] === 'true', 'page: the hall switcher shows every hall, current one pressed');
    // card toggle
    const art = () => p.q(n => n.attrs['data-card'] === 'japan')[0];
    art().fire('click');
    ok(p.HS().card === 'japan' && p.last() === '/?lang=zh&card=japan', 'page: clicking a card selects it and writes the URL');
    art().fire('click');
    ok(p.HS().card === null && p.last() === '/?lang=zh', 'page: clicking the selected card again clears it');
    // chip with scroll never toggles off
    p.q(n => n.attrs['data-card'] === 'jingwei')[0].fire('click');
    const chip = () => p.q(n => n.attrs['data-go'] === 'fajiu' && !n.attrs['data-hall'])[0];
    chip().fire('click'); chip().fire('click');
    ok(p.HS().card === 'fajiu', 'page: following a link chip twice keeps the card selected');
    // cross-hall chip
    const hallChip = p.q(n => n.attrs['data-hall'] === 'south-east-asia' && n.attrs['data-go'] === 'philippine')[0];
    hallChip.fire('click');
    ok(p.HS().hall === 'south-east-asia' && p.HS().card === 'philippine' && p.last() === '/?hall=south-east-asia&lang=zh&card=philippine', 'page: a cross-hall chip opens the other hall on the same card');
    ok(p.scrolls[p.scrolls.length - 1][1].block === 'center', 'page: a cross-hall jump centres the card');
    ok(p.dataH[0].textContent === ATLAS.halls['south-east-asia'].title.zh, 'page: hall text switches with the hall');
    // switcher and language
    p.sw()[0].onclick();
    ok(p.HS().hall === 'east-asia' && p.HS().card === null && p.last() === '/?lang=zh', 'page: the switcher changes hall and drops the card');
    p.byIdx['b-en'].onclick();
    ok(p.HS().lang === 'en' && p.last() === '/' && p.document.documentElement.lang === 'en', 'page: EN button drops lang from the URL');
  }
  {
    const p = boot('?card=tangkuban');
    ok(p.HS().hall === 'south-east-asia' && p.last() === '/?hall=south-east-asia&card=tangkuban', 'page: a card-only link to hall 2 opens hall 2');
  }
  {
    const p = boot('?hall=south-east-asia', { skip: ['/halls/south-east-asia.js'] });
    ok(p.HS().hall === 'east-asia', 'page: a link to a hall that failed to load falls back to hall 1');
    ok(p.q(n => n.className === 'hall-warn').length === 1 && p.errors.some(e => String(e[1]).includes('hall south-east-asia failed to load')), 'page: a hall that failed to load shows a visible warning and is named in the console');
  }
  {
    const p = boot('', { skip: ['/halls/east-asia-land.js'] });
    ok(p.q(n => n.className === 'hall-warn').length === 1 && p.errors.some(e => String(e[1]).includes('map shapes missing')), 'page: missing map shapes are reported, not silent');
  }
  {
    const p = boot('?lang=zh', { skip: ['/hall.js'] });
    ok(p.q(n => n.className === 'hall-warn' && /failed to load/.test(n.textContent)).length === 1, 'page: without the hall core the page says so instead of going blank');
  }
};
