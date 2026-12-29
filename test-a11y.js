// OpenEarth — coverage burn 2026-12-21: where things sit on the map, the CSS the renderer relies on,
// contrast, keyboard use, and the page's own fallbacks (history blocked, reduced motion).
// Run through test.js (`node test.js`). Known bugs go through `known` (prints KNOWN BUG, CI stays
// green); flip them to `ok` once product code is fixed.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const H = require('./hall.js');
const ORDER = require('./halls/index.js');

module.exports = function (ok, known) {
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const ATLAS = H.resolveHalls(ORDER.map(id => require('./halls/' + id + '.js')));
  const LAND = {}; ORDER.forEach(id => { LAND[id] = require('./halls/' + id + '-land.js'); });
  const html = read('index.html');

  // --- geography against the drawn land (even-odd point in polygon) ---------------
  const rings = d => d.split('Z').filter(Boolean).map(s => s.slice(1).split('L').map(p => p.split(' ').map(Number)));
  function inside(d, [x, y]) {
    let hit = false;
    rings(d).forEach(r => r.forEach(([ax, ay], i) => {
      const [bx, by] = r[(i || r.length) - 1];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
    }));
    return hit;
  }
  ok(inside('M0 0L10 0L10 10L0 10Z', [5, 5]) && !inside('M0 0L10 0L10 10L0 10Z', [15, 5]), 'geo: the point-in-land helper works');
  ORDER.forEach(hid => {
    const hall = ATLAS.halls[hid];
    const landAt = c => LAND[hid].filter(l => inside(l.d, H.project(hall.view, c.at[0], c.at[1])));
    hall.cards.forEach(c => {
      const name = hid + ': ' + c.id;
      if (c.kind === 'sea') {
        const on = landAt(c).map(l => l.iso).join();
        // KNOWN BUG 11: the Strait of Malacca label is anchored on Sumatra.
        (c.id === 'malacca' ? known : ok)(on === '', name + ' sea label is anchored on water' + (on ? ' (it is on ' + on + ')' : ''));
      }
      if (c.kind === 'place') ok(landAt(c).some(l => l.hall), name + ' place pin stands on land of this hall');
      if (c.kind === 'country') {
        ok(['en', 'zh'].every(l => !c.short || c.where[l].includes(c.short[l]) || c.name[l].includes(c.short[l])), name + ' map label is the capital (or the name) its card gives');
        ok(/^Landlocked|\blandlocked country\b/i.test(c.body.en) === !(c.seas || []).length, name + ' says landlocked exactly when it lists no sea');
      }
    });
  });

  // --- the CSS the renderer relies on ----------------------------------------------
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const has = cls => new RegExp('\\.' + cls + '(?![\\w-])').test(css);
  // Without these rules a state still changes in the DOM but nothing changes on screen.
  ['m-land', 'm-hall', 'm-lit', 'm-sealabel', 'm-pin', 'm-on', 'is-on', 'hcard', 'pill', 'lbl-fact', 'lbl-legend', 'chip', 'chip-hall', 'hall-warn', 'hall-map']
    .forEach(c => {
      ok(has(c), 'css: .' + c + ' has a rule');
      ok(new RegExp('[\'" ]' + c + '[\'" ]').test(read('hall.js') + html.replace(css, '')), 'css: .' + c + ' is still a class the code writes');
    });
  ok(/\.m-pin:focus-visible circle/.test(css) && /\.m-pin:focus-visible path/.test(css), 'css: pins remove the outline but draw their own focus ring (dot and diamond)');
  const reduced = (css.match(/prefers-reduced-motion:reduce\)\{([\s\S]*)$/) || [])[1] || '';
  const moving = [...css.replace(reduced, '').matchAll(/([^{}]+)\{[^{}]*transition:/g)].map(m => m[1].trim());
  ok(moving.length > 0 && moving.every(s => reduced.includes(s)), 'css: every transition is switched off under reduced motion: ' + moving.join(' | '));

  // --- contrast (WCAG AA, 4.5:1) of the text colours really used ---------------------
  const vars = {}; [...css.matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)].forEach(m => { vars[m[1]] = m[2]; });
  function prop(sel, name) {
    const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(m => m[1].split(',').map(s => s.trim()).includes(sel));
    const v = rule && (rule[2].match(new RegExp('(?:^|;)' + name + ':([^;]+)')) || [])[1];
    return v && v.replace(/var\(--([\w-]+)\)/, (m, k) => vars[k]);
  }
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  ok(Math.abs(ratio('#ffffff', '#000000') - 21) < 0.01, 'contrast: helper gives 21:1 for black on white');
  [['body text', prop('body', 'color'), prop('body', 'background')],
    ['muted text on a card', prop('.hcard-where', 'color'), prop('.hcard', 'background')],
    ['card body', prop('.hcard-body', 'color'), prop('.hcard', 'background')],
    ['card link', prop('a', 'color'), prop('.hcard', 'background')],
    ['Fact pill', prop('.lbl-fact', 'color'), prop('.lbl-fact', 'background')],
    ['Legend pill', prop('.lbl-legend', 'color'), prop('.hcard', 'background')],
    ['sea label', prop('.m-sealabel', 'fill'), prop('.m-sea', 'fill')],
    ['pressed hall button', prop('.hall-switch button[aria-pressed="true"]', 'color'), prop('.hall-switch button[aria-pressed="true"]', 'background')],
    ['pressed language button', prop('.lang-switch button[aria-pressed="true"]', 'color'), prop('.lang-switch button[aria-pressed="true"]', 'background')],
    ['warning', prop('.hall-warn', 'color'), prop('body', 'background')]
  ].forEach(([what, fg, bg]) => {
    const good = /^#[0-9a-f]{6}$/i.test(fg || '') && /^#[0-9a-f]{6}$/i.test(bg || '');
    ok(good && ratio(fg, bg) >= 4.5, 'contrast: ' + what + ' ' + fg + ' on ' + bg + (good ? ' = ' + ratio(fg, bg).toFixed(2) : ' (colour not found)'));
  });

  // --- the real page script on a fake DOM that tracks focus ---------------------------
  function boot(search, opts = {}) {
    const doc = { activeElement: null }; const ids = {}; const scrolls = []; const urls = [];
    function node(tag) {
      return { tagName: String(tag).toUpperCase(), children: [], attrs: {}, dataset: {}, listeners: {}, className: '', textContent: '',
        get firstChild() { return this.children[0] || null; },
        set innerHTML(v) { this.children = []; },
        set id(v) { this.attrs.id = v; }, get id() { return this.attrs.id; },
        setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
        appendChild(c) { this.children.push(c); return c; }, prepend(c) { this.children.unshift(c); },
        removeChild(c) { this.children.splice(this.children.indexOf(c), 1); return c; },
        addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
        fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, preventDefault() {} }, ev))); },
        focus() { doc.activeElement = this; },
        scrollIntoView(o) { scrolls.push(o); } };
    }
    const all = (n, pred, out = []) => { if (pred(n)) out.push(n); n.children.forEach(c => all(c, pred, out)); return out; };
    ['hallCards', 'hallMap', 'hallSwitch', 'b-en', 'b-zh'].forEach(id => { ids[id] = node('div'); ids[id].id = id; });
    Object.assign(doc, { documentElement: {}, createElement: node, createElementNS: (ns, t) => node(t),
      createTextNode: t => Object.assign(node('#text'), { textContent: t }), querySelectorAll: () => [],
      getElementById: id => ids[id] || all(ids.hallCards, n => n.attrs.id === id)[0] || null });
    const ctx = { document: doc, location: { search, pathname: '/', hash: opts.hash || '' }, console: { error() {}, log() {} },
      history: { replaceState(a, b, u) { if (opts.noHistory) throw new Error('SecurityError'); urls.push(u); } },
      matchMedia: q => ({ matches: !!opts.reduced && q === '(prefers-reduced-motion: reduce)' }) };
    ctx.window = ctx; vm.createContext(ctx);
    [...html.matchAll(/<script src="(\/hall[^"]*)"><\/script>/g)].forEach(m => vm.runInContext(read(m[1].slice(1)), ctx));
    vm.runInContext([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /function hallRender/.test(s)), ctx);
    const card = id => all(ids.hallCards, n => n.tagName === 'ARTICLE' && n.attrs['data-card'] === id)[0];
    const mark = id => all(ids.hallMap, n => n.attrs['data-card'] === id)[0];
    return { doc, ids, scrolls, urls, all, card, mark, HS: () => vm.runInContext('HS', ctx) };
  }
  {
    const p = boot('?card=fajiu', { noHistory: true });
    p.card('japan').fire('click');
    ok(p.HS().card === 'japan' && p.card('japan').attrs['aria-current'] === 'true', 'page: with history blocked (file://, sandboxed frame) selecting still works');
    p.ids['b-zh'].onclick();
    ok(p.HS().lang === 'zh' && p.doc.documentElement.lang === 'zh-Hant', 'page: with history blocked the language switch still works');
  }
  {
    const p = boot('', { hash: '#hall' });
    p.card('japan').fire('click');
    ok(p.urls[p.urls.length - 1] === '/?card=japan#hall', 'page: selecting a card keeps the URL fragment');
  }
  ok(['auto', 'smooth'].every(want => {
    const p = boot('', { reduced: want === 'auto' }); p.card('japan').fire('click');
    return p.scrolls.length === 1 && p.scrolls[0].behavior === want;
  }), 'page: selecting a card scrolls smoothly, or at once under reduced motion');
  {
    const p = boot('');
    const pins = p.all(p.ids.hallMap, n => /m-pin/.test(n.attrs.class || ''));
    ok(pins.length > 0 && pins.every(n => n.attrs.tabindex === '0' && n.attrs.role === 'button' && n.attrs['aria-label']), 'a11y: every pin is a focusable, named button');
    // KNOWN BUG 12
    const seas = p.all(p.ids.hallMap, n => /m-sealabel/.test(n.attrs.class || ''));
    known(seas.length > 0 && seas.every(n => n.attrs.tabindex === '0' && (n.listeners.keydown || []).length),
      'a11y: sea labels on the map work from the keyboard (they have a click handler only)');
    // KNOWN BUG 13
    known(p.ids.hallMap.children[0].attrs.role !== 'img',
      'a11y: the map does not hide its pins from screen readers (svg role="img" makes its children presentational, but the pins are buttons)');
    // KNOWN BUG 14
    const pin = p.mark('japan'); pin.focus(); pin.fire('keydown', { key: 'Enter' });
    ok(p.HS().card === 'japan', 'a11y: Enter on a pin selects it on the real page');
    known(p.all(p.ids.hallMap, n => n === p.doc.activeElement).length + p.all(p.ids.hallCards, n => n === p.doc.activeElement).length === 1,
      'a11y: keyboard focus survives selecting a pin (every select rebuilds the map and cards, so the focused pin is removed and Tab starts over)');
  }
};
