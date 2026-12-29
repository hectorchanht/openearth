// OpenEarth — coverage burn 2026-12-14 (third pass): page copy and static files against the data.
// Run through test.js (`node test.js`), which passes its `ok` in. Known bugs go through `known`.
// README: "Keep this line and the page's STATUS section in step with what is actually live."
// Until now only fixed strings were checked, so adding a card or a hall left STATUS silently stale.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const H = require('./hall.js');
const ORDER = require('./halls/index.js');

module.exports = function (ok, known) {
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const html = read('index.html');
  const ATLAS = H.resolveHalls(ORDER.map(id => require('./halls/' + id + '.js')));

  // --- the page dictionary L -------------------------------------------------------
  const lSrc = (html.match(/const L=(\{[\s\S]*?\});var HS=/) || [])[1];
  ok(!!lSrc, 'copy: the page dictionary L is found');
  const L = lSrc ? vm.runInNewContext('(' + lSrc + ')') : {};
  const used = [...html.matchAll(/data-i="([^"]+)"/g)].map(m => m[1]);
  ok(used.length > 0 && used.every(k => Array.isArray(L[k])), 'copy: every data-i key has an entry in L (a missing one keeps English in 繁中 mode)');
  ok(Object.keys(L).every(k => used.includes(k)), 'copy: every L entry is used on the page (no orphan copy)');
  ok(Object.keys(L).every(k => L[k].length === 2 && L[k].every(s => typeof s === 'string' && s.trim())), 'copy: every L entry has non-empty EN and 繁中');
  // the static text in the HTML is what shows before JS and to crawlers: it must be the EN copy
  const staticOf = k => { const m = html.match(new RegExp('data-i="' + k + '"[^>]*>([^<]*)<')); return m && m[1]; };
  const stale = used.filter(k => staticOf(k) && staticOf(k) !== L[k][0]);
  ok(stale.length === 0, 'copy: static EN text in index.html matches L (stale: ' + stale.join() + ')');
  const blank = used.filter(k => !staticOf(k));
  known(blank.length === 0, 'copy: the founding record (What it is, END GOAL, ROADMAP, STATUS) is in the HTML, not only written by JS (' +
    blank.length + ' of ' + used.length + ' data-i elements are empty until setLang() runs; <noscript> covers the hall only)');

  // --- STATUS counts follow the halls ---------------------------------------------
  const EN = (L.k13 || [''])[0], ZH = (L.k13 || ['', ''])[1];
  const count = (h, kind) => h.cards.filter(c => c.kind === kind).length;
  const owned = new Set();
  ATLAS.order.forEach(id => ATLAS.halls[id].cards.filter(c => !c.home).forEach(c => owned.add(c.id)));
  ok(ATLAS.order.every(id => EN.includes(ATLAS.halls[id].name.en + ' (') && ZH.includes(ATLAS.halls[id].name.zh + '（')),
    'STATUS: every live hall is named in EN and 繁中');
  ATLAS.order.forEach(id => {
    const h = ATLAS.halls[id];
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const en = EN.match(new RegExp(esc(h.name.en) + ' \\([0-9-]+\\): (\\d+) countries(?: and regions)?, (\\d+) seas'));
    const zh = ZH.match(new RegExp(esc(h.name.zh) + '（[0-9-]+）：(\\d+) 個國家(?:與地區)?、(\\d+) 個海'));
    ok(!!en && +en[1] === count(h, 'country') && +en[2] === count(h, 'sea'),
      'STATUS (EN): ' + id + ' counts match the hall (' + count(h, 'country') + ' countries, ' + count(h, 'sea') + ' seas)');
    ok(!!zh && +zh[1] === count(h, 'country') && +zh[2] === count(h, 'sea'),
      'STATUS (繁中): ' + id + ' counts match the hall');
    ok(count(h, 'myth') === 1, 'STATUS: ' + id + ' has the one myth STATUS describes');
  });
  ok(new RegExp('\\b' + owned.size + ' checkable cards').test(EN) && ZH.includes('合共 ' + owned.size + ' 張'),
    'STATUS: the card total (' + owned.size + ', shared cards once) matches in EN and 繁中');
  const shared = [...new Map(ATLAS.order.flatMap(id => ATLAS.halls[id].cards.filter(c => c.home)).map(c => [c.id, c])).values()];
  ok(shared.length > 0 && shared.every(c => EN.includes(c.name.en.replace(/^the /i, '')) && ZH.includes(c.name.zh)),
    'STATUS: every shared card is named in EN and 繁中 (' + shared.map(c => c.id).join() + ')');
  const words = { 2: ['two', '兩'], 3: ['three', '三'], 4: ['four', '四'] }[ATLAS.order.length] || [String(ATLAS.order.length), String(ATLAS.order.length)];
  ok(EN.startsWith('Growing — ' + words[0] + ' geography halls') && ZH.includes(words[1] + '個地理館'), 'STATUS: the hall count in words matches halls/index.js');
  ok((L.k7 || [''])[0].includes(ATLAS.order.length + ' halls live: ' + ATLAS.order.map(id => ATLAS.halls[id].name.en).join(', ')) &&
    (L.k7 || ['', ''])[1].includes('館已上線：' + ATLAS.order.map(id => ATLAS.halls[id].name.zh).join('、')),
    'STATUS line: names every hall, in order, in EN and 繁中');
  // README.md is Traditional Chinese (the default), README.en.md English: each Status line follows the halls
  [['README.md', /^狀態：.*$/m, 'zh'], ['README.en.md', /^Status: .*$/m, 'en']].forEach(([f, re, lang]) => {
    const rs = (read(f).match(re) || [''])[0];
    const bare = n => n[lang].replace(/^the /i, '');
    ok(ATLAS.order.every(id => rs.includes(bare(ATLAS.halls[id].name))) && shared.every(c => rs.includes(bare(c.name))),
      f + ' Status line names every hall and every shared card');
  });
  // two READMEs drift apart silently: both must name the same files, sections and hall dates
  const facts = f => {
    const t = read(f);
    return {
      code: [...new Set([...t.matchAll(/`([^`\n]+)`/g)].map(m => m[1]).filter(c => /^[\w<>./-]+\.(js|md|html|png|geojson)$/.test(c)))].sort().join(),
      dates: [...new Set(t.match(/\d{4}-\d{2}-\d{2}/g) || [])].sort().join(),
      heads: (t.match(/^## /gm) || []).length,
      bullets: (t.match(/^(- |\d+\. )/gm) || []).length
    };
  };
  const a = facts('README.md'), b = facts('README.en.md');
  Object.keys(a).forEach(k => ok(a[k] === b[k] && !!a[k], 'README.md and README.en.md agree on ' + k + ' (' + a[k] + ' / ' + b[k] + ')'));
  ok(a.code.split(',').filter(c => !/[<>]|geojson/.test(c)).every(c => fs.existsSync(path.join(__dirname, c))), 'README: every file it names exists');

  // --- 繁中 copy is Traditional ----------------------------------------------------
  // Characters that exist only in Simplified Chinese; one slipping into 繁中 copy goes unnoticed.
  const SIMP = /[这们国说时会个来对发后为关图层页馆连载还边汉语书东亚岛湾龙门见经传线开间态览录简体结]/;
  const zhTexts = [];
  Object.keys(L).forEach(k => zhTexts.push(['L.' + k, L[k][1]]));
  ATLAS.order.forEach(id => {
    const h = ATLAS.halls[id];
    ['name', 'title', 'intro', 'scope', 'mapAlt'].forEach(k => zhTexts.push([id + '.' + k, h[k] && h[k].zh]));
    h.cards.forEach(c => ['name', 'short', 'where', 'body'].forEach(k => c[k] && zhTexts.push([id + '/' + c.id + '.' + k, c[k].zh])));
  });
  const simp = zhTexts.filter(([, s]) => typeof s === 'string' && SIMP.test(s)).map(([w, s]) => w + ' "' + s.match(SIMP)[0] + '"');
  ok(simp.length === 0, 'copy: no Simplified-only characters in any 繁中 text (' + simp.join('; ') + ')');

  // --- static files the pages point at ---------------------------------------------
  const pngSize = f => { const b = fs.readFileSync(path.join(__dirname, f)); return b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
  ['index.html', '404.html'].forEach(f => {
    const refs = [...read(f).matchAll(/(?:href|src|content)="(\/[^"/][^"]*|\/)"/g)].map(m => m[1].split(/[?#]/)[0]).filter(r => r !== '/');
    const missing = refs.filter(r => !fs.existsSync(path.join(__dirname, r)));
    ok(missing.length === 0, f + ': every local file it links exists (missing: ' + missing.join() + ')');
  });
  const man = JSON.parse(read('site.webmanifest'));
  ok(man.name && man.short_name && /^#[0-9a-f]{6}$/i.test(man.theme_color), 'manifest: name and theme colour set');
  (man.icons || []).forEach(i => {
    const sz = fs.existsSync(path.join(__dirname, i.src)) && pngSize(i.src);
    ok(!!sz && sz.join('x') === i.sizes, 'manifest icon ' + i.src + ' exists and is ' + i.sizes);
  });
  ok((pngSize('favicon-32.png') || []).join('x') === '32x32', 'favicon-32.png is 32x32');
  ok((pngSize('apple-touch-icon.png') || []).join('x') === '180x180', 'apple-touch-icon.png is 180x180');
  const r404 = read('404.html');
  ok(/name="robots" content="noindex"/.test(r404) && /href="\/"/.test(r404) && /<html lang="en">/.test(r404), '404: noindex, a link home, a language');
  ok(/<title>[^<]*OpenEarth[^<]*<\/title>/.test(r404), '404: title names the site');
};
