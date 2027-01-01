// OpenEarth — coverage burn 2026-12-21: where things sit on the map, the CSS the renderer relies on,
// contrast, keyboard use, and the page's own fallbacks (history blocked, reduced motion).
// Run through test.js (`node test.js`). Known bugs go through `known` (prints KNOWN BUG, CI stays
// green); flip them to `ok` once product code is fixed.
'use strict';
const { H, ORDER, ATLAS, LANDS: LAND, read, html, css, all, bootPage: boot, styleOf, contrast } = require('./test-helpers.js');

module.exports = function (ok, known) {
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
  ok(Math.abs(contrast('#ffffff', '#000000') - 21) < 0.01, 'contrast: helper gives 21:1 for black on white');
  // Each theme is read on its own: the light tokens come last in the file and would hide a bad dark one.
  ['dark', 'light'].forEach(theme => {
    const prop = (sel, name) => styleOf(theme, sel, name);
    [['body text', prop('body', 'color'), prop('body', 'background')],
      ['muted text on a card', prop('.hcard-where', 'color'), prop('.hcard', 'background')],
      ['card body', prop('.hcard-body', 'color'), prop('.hcard', 'background')],
      ['card link', prop('a', 'color'), prop('.hcard', 'background')],
      ['Fact pill', prop('.lbl-fact', 'color'), prop('.lbl-fact', 'background')],
      ['Legend pill', prop('.lbl-legend', 'color'), prop('.hcard', 'background')],
      ['sea label', prop('.m-sealabel', 'fill'), prop('.m-sea', 'fill')],
      ['selected sea label', prop('.m-sealabel.m-on', 'fill'), prop('.m-sea', 'fill')],
      ['pin label on the sea', prop('.m-pin text', 'fill'), prop('.m-sea', 'fill')],
      ['pin label on other land', prop('.m-pin text', 'fill'), prop('.m-land', 'fill')],
      ['pin label on hall land', prop('.m-pin text', 'fill'), prop('.m-hall', 'fill')],
      ['selected pin label on lit land', prop('.m-pin.m-on text', 'fill'), prop('.m-lit', 'fill')],
      ['hall intro', prop('.hall .intro', 'color'), prop('body', 'background')],
      ['hall scope', prop('.hall .scope', 'color'), prop('body', 'background')],
      ['chip', prop('.chip', 'color'), prop('.hcard', 'background')],
      ['cross-hall chip', prop('.chip.chip-hall', 'color'), prop('.hcard', 'background')],
      ['card sources', prop('.hcard-src', 'color'), prop('.hcard', 'background')],
      ['pressed hall button', prop('.hall-switch button[aria-pressed="true"]', 'color'), prop('.hall-switch button[aria-pressed="true"]', 'background')],
      ['pressed language button', prop('.lang-switch button[aria-pressed="true"]', 'color'), prop('.lang-switch button[aria-pressed="true"]', 'background')],
      ['warning', prop('.hall-warn', 'color'), prop('body', 'background')]
    ].forEach(([what, fg, bg]) => {
      const good = /^#[0-9a-f]{6}$/i.test(fg || '') && /^#[0-9a-f]{6}$/i.test(bg || '');
      ok(good && contrast(fg, bg) >= 4.5, 'contrast: ' + theme + ' ' + what + ' ' + fg + ' on ' + bg + (good ? ' = ' + contrast(fg, bg).toFixed(2) : ' (colour not found)'));
    });
  });

  // --- the real page script on a fake DOM that tracks focus ---------------------------
  {
    const p = boot('?card=fajiu', { noHistory: true });
    p.card('japan').fire('click');
    ok(p.HS().card === 'japan' && p.card('japan').attrs['aria-current'] === 'true', 'page: with history blocked (file://, sandboxed frame) selecting still works');
    p.ids['b-zh'].onclick();
    ok(p.HS().lang === 'zh' && p.document.documentElement.lang === 'zh-Hant', 'page: with history blocked the language switch still works');
  }
  {
    const p = boot('', { hash: '#hall' });
    p.card('japan').fire('click');
    ok(p.last() === '/?card=japan#hall', 'page: selecting a card keeps the URL fragment');
  }
  ok(['auto', 'smooth'].every(want => {
    const p = boot('', { reduced: want === 'auto' }); p.card('japan').fire('click');
    return p.scrolls.length === 1 && p.scrolls[0][1].behavior === want;
  }), 'page: selecting a card scrolls smoothly, or at once under reduced motion');
  {
    const p = boot('');
    const pins = all(p.ids.hallMap, n => /m-pin/.test(n.attrs.class || ''));
    ok(pins.length > 0 && pins.every(n => n.attrs.tabindex === '0' && n.attrs.role === 'button' && n.attrs['aria-label']), 'a11y: every pin is a focusable, named button');
    // KNOWN BUG 12
    const seas = all(p.ids.hallMap, n => /m-sealabel/.test(n.attrs.class || ''));
    known(seas.length > 0 && seas.every(n => n.attrs.tabindex === '0' && (n.listeners.keydown || []).length),
      'a11y: sea labels on the map work from the keyboard (they have a click handler only)');
    // KNOWN BUG 13
    known(p.ids.hallMap.children[0].attrs.role !== 'img',
      'a11y: the map does not hide its pins from screen readers (svg role="img" makes its children presentational, but the pins are buttons)');
    // KNOWN BUG 14
    const pin = p.mark('japan'); pin.focus(); pin.fire('keydown', { key: 'Enter' });
    ok(p.HS().card === 'japan', 'a11y: Enter on a pin selects it on the real page');
    known(all(p.ids.hallMap, n => n === p.document.activeElement).length + all(p.ids.hallCards, n => n === p.document.activeElement).length === 1,
      'a11y: keyboard focus survives selecting a pin (every select rebuilds the map and cards, so the focused pin is removed and Tab starts over)');
  }
};
