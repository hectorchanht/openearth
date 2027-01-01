// OpenEarth — coverage burn 2027-01-01: the page shell added 2026-12-31 / 2027-01-01: the light/dark theme,
// the language carried between Dawn apps, and the offline list.
// Run through test.js (`node test.js`), which passes its `ok` and `known` in.
// The theme script is inlined, so it runs here for real. dawn-lang.js and dawn-offline are served from
// dawnstudio.app: nothing is fetched here, only this page's side of the contract is checked.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { H, ORDER, ATLAS, read, html, css, rules, inlineScripts, tokens, bootPage } = require('./test-helpers.js');

module.exports = function (ok, known) {
  const head = html.slice(0, html.indexOf('</head>'));
  const tag = re => (html.match(re) || [''])[0];

  // --- theme ------------------------------------------------------------------------
  const THEME = inlineScripts.find(s => /"dawn-theme"/.test(s));
  ok(!!THEME, 'theme: the script is inlined in the page');
  const BG = { dark: tokens('dark').bg, light: tokens('light').bg };
  const metaDefault = (html.match(/<meta name="theme-color" content="([^"]+)"/) || [])[1];
  // Run the theme script as a visitor whose storage holds `saved`.
  function theme(saved, opts = {}) {
    const store = saved === undefined ? {} : { 'dawn-theme': saved }, clicks = [];
    const el = attrs => ({ attrs, style: {}, setAttribute(k, v) { attrs[k] = String(v); }, getAttribute: k => k in attrs ? attrs[k] : null });
    const root = el({}), meta = el({ content: metaDefault });
    const blocked = () => { if (opts.blocked) throw new Error('SecurityError'); };
    const ctx = {
      document: { documentElement: root, querySelector: s => /theme-color/.test(s) ? meta : null, addEventListener: (t, f) => { if (t === 'click') clicks.push(f); } },
      localStorage: { getItem: k => { blocked(); return k in store ? store[k] : null; }, setItem: (k, v) => { blocked(); store[k] = String(v); } }
    };
    ctx.window = ctx;
    vm.runInNewContext(THEME, ctx);
    return { store, now: () => root.attrs['data-theme'], scheme: () => root.style.colorScheme, bar: () => meta.attrs.content,
      click: onToggle => clicks.forEach(f => f({ target: { closest: s => onToggle && s === '[data-theme-toggle]' ? {} : null } })) };
  }
  {
    const t = theme();
    ok(t.now() === 'dark' && t.scheme() === 'dark' && t.bar() === BG.dark, 'theme: the first open is dark');
    ok(!('dawn-theme' in t.store), 'theme: opening the page saves no choice the visitor did not make');
    t.click(false);
    ok(t.now() === 'dark', 'theme: a click elsewhere on the page does not switch it');
    t.click(true);
    ok(t.now() === 'light' && t.scheme() === 'light' && t.store['dawn-theme'] === 'light', 'theme: the button switches to light and saves it');
    ok(t.bar() === BG.light, 'theme: the browser bar follows the page background (' + t.bar() + ')');
    t.click(true);
    ok(t.now() === 'dark' && t.store['dawn-theme'] === 'dark' && t.bar() === BG.dark, 'theme: the button switches back to dark');
  }
  {
    const t = theme('light');
    ok(t.now() === 'light' && t.scheme() === 'light' && t.bar() === BG.light, 'theme: a saved light choice is applied before the first paint');
    ok(theme('sepia').now() === 'dark', 'theme: a saved value the page does not know falls back to dark');
    const b = theme(undefined, { blocked: true });
    ok(b.bar() === BG.dark, 'theme: with storage blocked the page opens in its dark default');
    b.click(true);
    ok(b.now() === 'light' && b.bar() === BG.light, 'theme: with storage blocked the button still works for this visit');
  }
  ok(metaDefault === BG.dark, 'theme: without JavaScript the browser bar matches the dark page');
  ok(head.indexOf('<meta name="theme-color"') < head.indexOf('data-dawn-theme') && head.indexOf('data-dawn-theme') < head.indexOf('<style>'),
    'theme: the script runs in <head>, after the meta it changes and before the styles (no flash of the wrong theme)');
  const btn = tag(/<button[^>]*data-theme-toggle[^>]*>/);
  ok(/type="button"/.test(btn) && /aria-label="[^"]+"/.test(btn), 'theme: the header has the switch, as a named button');
  // a colour token with no light value keeps its dark one on the cream page; the brand orange is the one shared on purpose
  const dark = tokens('dark'), light = tokens('light');
  const same = Object.keys(dark).filter(k => /^#/.test(dark[k]) && dark[k] === light[k]);
  ok(same.join() === 'accent', 'theme: every colour but the brand accent has its own light value (shared: ' + same.join() + ')');
  const unset = [...new Set([...css.matchAll(/var\(--([\w-]+)\)/g)].map(m => m[1]))].filter(k => !(k in dark));
  ok(unset.length === 0, 'theme: every token the styles use is defined (' + unset.join() + ')');
  // a fixed text colour is only safe on a fixed or shared background
  const fixedText = rules.filter(r => /(?:^|;)(?:color|fill):#/.test(r.body));
  const unsafe = fixedText.filter(r => !/(?:^|;)background:(?:#|var\(--accent\))/.test(r.body)).map(r => r.sels.join());
  ok(fixedText.length > 0 && unsafe.length === 0, 'theme: text with a fixed colour sits on a background that does not change with the theme (' + unsafe.join(' | ') + ')');

  // --- language carried between Dawn apps --------------------------------------------
  const langTag = tag(/<script[^>]*dawn-lang\.js"[^>]*>/);
  const attr = k => (langTag.match(new RegExp(k + '="([^"]*)"')) || [])[1];
  ok(head.includes(langTag) && langTag && !/\b(defer|async)\b/.test(langTag), 'lang: dawn-lang.js is in <head> and blocking, so it reads ?lang= before the page rewrites the URL');
  const codes = (attr('data-langs') || '').split(',');
  ok(codes.join() === 'en,zh' && codes.every(c => H.parseState('?lang=' + c, ATLAS).lang === c), 'lang: the codes it is told are the ones ?lang= understands');
  codes.forEach(c => {
    const id = (attr('data-click') || '').replace('{lang}', c).replace(/^#/, '');
    const p = bootPage(c === 'en' ? '?lang=zh' : '');
    ok(new RegExp('<button id="' + id + '"').test(html) && p.ids[id] && typeof p.ids[id].onclick === 'function', 'lang: the button it presses for ' + c + ' exists and is wired (#' + id + ')');
    p.ids[id].onclick();
    // dawn-lang watches <html lang>: that attribute is how it learns of a choice
    ok(p.HS().lang === c && p.document.documentElement.lang.split('-')[0] === c, 'lang: pressing it shows ' + c + ' and sets <html lang>');
  });
  {
    const p = bootPage('?card=japan', { hash: '#hall' });
    p.ids['b-zh'].onclick();
    ok(p.HS().card === 'japan' && p.last() === '/?lang=zh&card=japan#hall', 'lang: a saved 繁中 choice applied after load keeps the linked card');
  }
  {
    // KNOWN BUG 16: the saved language is applied by a button press after load, and by then analytics has
    // already recorded session_start and pageview with the default. DawnLang.pick() is there to be asked first.
    const p = bootPage('', { globals: { DawnLang: { pick: () => 'zh' } } });
    known(p.HS().lang === 'zh', 'lang: a visitor whose saved language is 繁中 is shown it before analytics records the page view (today session_start and pageview say lang "en")');
  }

  // --- offline ------------------------------------------------------------------------
  const imports = [], sw = {};
  vm.runInNewContext(read('sw.js'), { self: sw, importScripts: u => imports.push([u, Array.isArray(sw.DAWN_OFFLINE)]) });
  const list = sw.DAWN_OFFLINE || [];
  ok(imports.length === 1 && imports[0][0] === 'https://dawnstudio.app/lib/dawn-offline/v1/dawn-offline-sw.js' && imports[0][1],
    'offline: sw.js sets its list, then loads the shared worker that reads it');
  ok(/\sdefer\b/.test(tag(/<script[^>]*dawn-offline\.js"[^>]*>/)), 'offline: the page loads the script that registers sw.js, without blocking');
  ok(list.includes('/') && new Set(list).size === list.length, 'offline: the home page is saved, and nothing is listed twice');
  const local = list.filter(u => u.startsWith('/')), exclude = JSON.parse(read('_routes.json')).exclude;
  const gone = local.filter(u => u !== '/' && !fs.existsSync(path.join(__dirname, u)));
  ok(gone.length === 0, 'offline: every saved file exists (' + gone.join() + ')');
  const shut = local.filter(u => !exclude.some(r => r.endsWith('*') ? u.startsWith(r.slice(0, -1)) : u === r));
  ok(shut.length === 0, 'offline: every saved file is published (' + shut.join() + ')');
  const needs = [...html.matchAll(/<(?:script|img)[^>]*\ssrc="([^"]+)"/g), ...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*\shref="([^"]+)"/g)].map(m => m[1])
    .concat(...ORDER.map(id => ['/halls/' + id + '.js', '/halls/' + id + '-land.js']));
  const lost = needs.filter(u => !list.includes(u));
  ok(needs.length > 10 && lost.length === 0, 'offline: everything the page loads is saved, so both halls open without a network (not saved: ' + lost.join() + ')');
  ok(list.filter(u => !u.startsWith('/')).every(u => needs.includes(u)), 'offline: no other site\'s file is saved unless the page loads it');
  ok(JSON.parse(read('dawn-publish.json')).offline === true, 'offline: dawn-publish keeps writing and checking the list');
};
