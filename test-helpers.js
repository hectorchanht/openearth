// OpenEarth — shared test setup: the shipped halls, a fake DOM, the real page booted on it, and the
// page's stylesheet read per theme. Every test file takes its setup from here; do not copy it again.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const H = require('./hall.js');
const ORDER = require('./halls/index.js');

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
const html = read('index.html');
const inlineScripts = [...html.matchAll(/<script(?: data-dawn-theme="[^"]*")?>([\s\S]*?)<\/script>/g)].map(m => m[1]);

// --- the shipped halls: raw, resolved, and their land ---------------------------
const RAW = {}, LANDS = {};
ORDER.forEach(id => { RAW[id] = require('./halls/' + id + '.js'); LANDS[id] = require('./halls/' + id + '-land.js'); });
const ATLAS = H.resolveHalls(ORDER.map(id => RAW[id]));

// --- fake DOM: enough for hall.js and the page script ---------------------------
// `hooks.focus(node)` and `hooks.scroll(node, options)` are told about focus() and scrollIntoView().
function makeDoc(hooks = {}) {
  const node = tag => ({
    tagName: String(tag).toUpperCase(), children: [], attrs: {}, dataset: {}, className: '', listeners: {}, _text: '',
    get firstChild() { return this.children[0] || null; },
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); },
    set textContent(v) { this._text = String(v); this.children = []; },
    set innerHTML(v) { this._text = ''; this.children = []; },
    set id(v) { this.attrs.id = v; }, get id() { return this.attrs.id; },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    appendChild(c) { this.children.push(c); return c; },
    prepend(c) { this.children.unshift(c); },
    removeChild(c) { this.children.splice(this.children.indexOf(c), 1); return c; },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, preventDefault() {} }, ev))); },
    focus() { if (hooks.focus) hooks.focus(this); },
    scrollIntoView(o) { if (hooks.scroll) hooks.scroll(this, o); }
  });
  return {
    createElement: node, createElementNS: (ns, t) => node(t),
    createTextNode: t => { const n = node('#text'); n._text = String(t); return n; }
  };
}
const doc = makeDoc();
const node = doc.createElement;
function all(n, pred, out = []) { if (pred(n)) out.push(n); n.children.forEach(c => all(c, pred, out)); return out; }

// --- the real index.html hall script, booted as a visitor landing on `search` -----
// opts: skip (script paths that fail to load), globals (what other scripts put on window), hash, noHistory (replaceState throws), reduced (reduced motion)
function bootPage(search, opts = {}) {
  const ids = {}, replaced = [], scrolls = [], errors = [];
  const document = makeDoc({ focus: n => { document.activeElement = n; }, scroll: (n, o) => scrolls.push([n.attrs.id, o]) });
  ['hallCards', 'hallMap', 'hallSwitch', 'b-en', 'b-zh'].forEach(id => {
    ids[id] = document.createElement(id.startsWith('b-') ? 'button' : 'div'); ids[id].id = id;
  });
  const texts = (key, names) => names.map(k => { const n = document.createElement('p'); n.dataset[key] = k; return n; });
  const dataH = texts('h', ['title', 'intro', 'scope']), dataI = texts('i', ['k5', 'k7']);
  Object.assign(document, {
    activeElement: null, documentElement: { lang: 'en' },
    getElementById: id => ids[id] || all(ids.hallCards, n => n.attrs.id === id)[0] || null,
    querySelectorAll: sel => sel === '[data-h]' ? dataH : sel === '[data-i]' ? dataI : []
  });
  const ctx = { document, location: { search, pathname: '/', hash: opts.hash || '' },
    history: { replaceState(a, b, url) { if (opts.noHistory) throw new Error('SecurityError'); replaced.push(url); } },
    matchMedia: q => ({ matches: !!opts.reduced && q === '(prefers-reduced-motion: reduce)' }),
    console: { error: (...a) => errors.push(a), log() {} } };
  Object.assign(ctx, opts.globals);
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  [...html.matchAll(/<script src="(\/hall[^"]*)"><\/script>/g)].map(m => m[1]).filter(s => !(opts.skip || []).includes(s))
    .forEach(s => vm.runInContext(read(s.slice(1)), ctx, { filename: s }));
  vm.runInContext(inlineScripts.find(s => /function hallRender/.test(s)), ctx, { filename: 'index.html' });
  const q = pred => all(ids.hallCards, pred);
  return { ctx, document, ids, replaced, scrolls, errors, dataH, q, last: () => replaced[replaced.length - 1],
    HS: () => vm.runInContext('HS', ctx), sw: () => all(ids.hallSwitch, n => n.tagName === 'BUTTON'),
    card: id => q(n => n.tagName === 'ARTICLE' && n.attrs['data-card'] === id)[0],
    mark: id => all(ids.hallMap, n => n.attrs['data-card'] === id)[0] };
}

// --- the page stylesheet, with the colour tokens of one theme ---------------------
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sels: m[1].split(',').map(s => s.trim()), body: m[2] }));
function tokens(theme) {
  const vars = {};
  rules.filter(r => r.sels.includes(':root') || r.sels.includes('[data-theme="' + theme + '"]'))
    .forEach(r => [...r.body.matchAll(/--([\w-]+):([^;]+)/g)].forEach(m => { vars[m[1]] = m[2].trim(); }));
  return vars;
}
// The value `sel` gives `name` in `theme`, as #rrggbb when it is a colour.
function styleOf(theme, sel, name) {
  const re = new RegExp('(?:^|;)' + name + ':([^;]+)'), vars = tokens(theme);
  const rule = rules.find(r => r.sels.includes(sel) && re.test(r.body));
  const v = rule && rule.body.match(re)[1].trim().replace(/var\(--([\w-]+)\)/g, (m, k) => vars[k]);
  return v && v.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3');
}
// WCAG contrast ratio of two #rrggbb colours.
function contrast(a, b) {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

module.exports = { H, ORDER, RAW, LANDS, ATLAS, read, clone, html, css, rules, inlineScripts, makeDoc, doc, node, all, bootPage, tokens, styleOf, contrast };
