/* OpenEarth hall core — validates halls and their cards, and renders map + cards.
 * Rules (test.js fails if any breaks):
 *  - Every card wears exactly one truth label: fact (事實) or legend (傳說).
 *    Myth cards are always legend; geography (country, sea, place) is always fact.
 *  - Every card carries at least one https source with a title: checkable, not trusted.
 *  - Every cross-reference (a country's seas, a card's links) points at a real card.
 *  - A myth must link to a real place card: the link between legend and fact is the content.
 *  - Each hall carries its own map view; a card's place must fall inside it.
 *  - A card shared by two halls has one owner; the other hall borrows it (one owner per fact).
 *  - URL = state: ?hall=<id>&lang=zh&card=<id> reproduces exactly what the viewer saw.
 * Plain script, no build, no dependencies. Exposes window.OpenEarthHall and module.exports.
 */
(function (root) {
  'use strict';

  var LABELS = {
    fact:   { en: 'Fact',   zh: '事實', cls: 'lbl-fact' },
    legend: { en: 'Legend', zh: '傳說', cls: 'lbl-legend' }
  };
  var KINDS = ['country', 'sea', 'myth', 'place'];
  var KIND_LABEL = { country: 'fact', sea: 'fact', place: 'fact', myth: 'legend' };

  // --- map view ---------------------------------------------------------------
  // Equirectangular, x squeezed by cos(latRef) so the region keeps its shape.
  // Each hall carries its own `view`: { lon0, lon1, lat0, lat1, latRef, width? }.
  function makeView(v) {
    var w = v.width || 800;
    var pxLon = w / (v.lon1 - v.lon0);
    var pxLat = pxLon / Math.cos(v.latRef * Math.PI / 180);
    return { lon0: v.lon0, lon1: v.lon1, lat0: v.lat0, lat1: v.lat1, latRef: v.latRef, width: w,
      height: Math.round((v.lat1 - v.lat0) * pxLat), pxLon: pxLon, pxLat: pxLat };
  }
  function viewProblems(v) {
    if (!v || typeof v !== 'object') return ['hall needs a map view'];
    var bad = ['lon0', 'lon1', 'lat0', 'lat1', 'latRef'].filter(function (k) { return typeof v[k] !== 'number' || !isFinite(v[k]); });
    if (bad.length) return ['view needs numbers: ' + bad.join(', ')];
    if (!(v.lon0 < v.lon1 && v.lat0 < v.lat1 && v.lat0 >= -85 && v.lat1 <= 85 && Math.abs(v.latRef) < 80)) return ['view bounds are not a box on the map'];
    return [];
  }
  // [x, y] in the hall's SVG for a [lon, lat]. One projection for land, pins and labels.
  function project(view, lon, lat) {
    var V = makeView(view);
    return [(lon - V.lon0) * V.pxLon, (V.lat1 - lat) * V.pxLat];
  }

  function bi(v) {
    return !!v && typeof v === 'object' && typeof v.en === 'string' && v.en.trim() !== '' &&
      typeof v.zh === 'string' && v.zh.trim() !== '';
  }

  function inView(at, view) {
    return !!view && Array.isArray(at) && at.length === 2 && typeof at[0] === 'number' && typeof at[1] === 'number' &&
      at[0] >= view.lon0 && at[0] <= view.lon1 && at[1] >= view.lat0 && at[1] <= view.lat1;
  }

  // Problems with one card; empty list = card may be shown. `byId` resolves references,
  // `view` is the hall's map box.
  function cardProblems(card, byId, view) {
    var p = [];
    if (!card || typeof card !== 'object') return ['not an object'];
    if (card.borrow) return ['borrow: ' + card.borrow + '/' + card.id + ' is not a card another hall owns'];
    if (typeof card.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(card.id)) p.push('id must be lower-case slug');
    if (KINDS.indexOf(card.kind) === -1) p.push('kind must be ' + KINDS.join(', '));
    if (!LABELS.hasOwnProperty(card.label)) p.push('label must be fact or legend');
    else if (KIND_LABEL[card.kind] && card.label !== KIND_LABEL[card.kind]) p.push(card.kind + ' must be labelled ' + KIND_LABEL[card.kind]);
    ['name', 'where', 'body'].forEach(function (k) { if (!bi(card[k])) p.push(k + ' needs en and zh'); });
    if (card.kind !== 'myth' && !inView(card.at, view)) p.push('at must be [lon, lat] inside the map');
    if (!Array.isArray(card.sources) || card.sources.length === 0) p.push('needs at least one source');
    else card.sources.forEach(function (s, i) {
      if (!s || typeof s.title !== 'string' || !s.title.trim()) p.push('source ' + i + ' needs a title');
      if (!s || typeof s.url !== 'string' || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(s.url)) p.push('source ' + i + ' needs an https url');
    });
    if (byId) {
      (card.seas || []).forEach(function (id) {
        if (!byId[id] || byId[id].kind !== 'sea') p.push('seas: ' + id + ' is not a sea card');
      });
      (card.links || []).forEach(function (id) { if (!byId[id]) p.push('links: ' + id + ' is not a card'); });
      if (card.kind === 'myth' && !(card.links || []).some(function (id) { return byId[id] && byId[id].kind === 'place'; })) {
        p.push('myth must link to a real place card');
      }
    }
    return p;
  }

  function index(hall) {
    var byId = {};
    (hall && hall.cards || []).forEach(function (c) { if (c && c.id) byId[c.id] = c; });
    return byId;
  }

  // Problems with a whole hall; empty list = hall may be shown.
  function hallProblems(hall) {
    var p = [];
    if (!hall || typeof hall !== 'object') return ['not an object'];
    if (typeof hall.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(hall.id)) p.push('hall id must be lower-case slug');
    ['name', 'title', 'intro', 'scope', 'mapAlt'].forEach(function (k) { if (!bi(hall[k])) p.push('hall ' + k + ' needs en and zh'); });
    var vp = viewProblems(hall.view);
    if (vp.length) return p.concat(vp);
    if (!Array.isArray(hall.cards)) return p.concat('cards must be an array');
    var seen = {};
    hall.cards.forEach(function (c) {
      if (c && seen[c.id]) p.push('duplicate id ' + c.id);
      if (c) seen[c.id] = true;
    });
    var byId = index(hall), view = makeView(hall.view);
    hall.cards.forEach(function (c, i) {
      cardProblems(c, byId, view).forEach(function (m) { p.push('card ' + (c && c.id || i) + ': ' + m); });
    });
    KINDS.forEach(function (k) {
      if (!hall.cards.some(function (c) { return c && c.kind === k; })) p.push('hall needs at least one ' + k);
    });
    // Every sea must be reached from some country, or it floats unconnected.
    hall.cards.filter(function (c) { return c && c.kind === 'sea'; }).forEach(function (s) {
      var touched = hall.cards.some(function (c) { return c && (c.seas || []).indexOf(s.id) !== -1; });
      if (!touched) p.push('sea ' + s.id + ' is not on any country\'s coast');
    });
    return p;
  }

  // --- atlas: all halls, and the cards they share -----------------------------
  // A hall may borrow a card another hall owns: { borrow: '<hall id>', id: '<card id>', at?: [lon, lat] }.
  // The owner keeps the facts (one owner per fact); the borrower may only move the map label.
  // Resolved copies carry `home` (the owner hall) when borrowed, `alsoIn` (borrowing halls) on the owner.
  // Input halls are never mutated.
  function copyOf(o) { var c = {}; for (var k in o) if (o.hasOwnProperty(k)) c[k] = o[k]; return c; }
  function resolveHalls(list) {
    var raw = {}, order = [];
    (list || []).forEach(function (h) {
      if (h && typeof h === 'object' && typeof h.id === 'string' && !raw[h.id]) { raw[h.id] = h; order.push(h.id); }
    });
    var also = {};
    order.forEach(function (hid) {
      (Array.isArray(raw[hid].cards) ? raw[hid].cards : []).forEach(function (c) {
        if (c && c.borrow) (also[c.borrow + '/' + c.id] = also[c.borrow + '/' + c.id] || []).push(hid);
      });
    });
    var halls = {};
    order.forEach(function (hid) {
      var out = copyOf(raw[hid]);
      if (Array.isArray(out.cards)) out.cards = out.cards.map(function (c) {
        if (!c || typeof c !== 'object') return c;
        if (c.borrow) {
          var owner = c.borrow !== hid && raw[c.borrow];
          var src = owner && Array.isArray(owner.cards) && owner.cards.filter(function (o) { return o && o.id === c.id && !o.borrow; })[0];
          if (!src) return { id: c.id, borrow: c.borrow };
          var b = copyOf(src);
          if (c.at) b.at = c.at;
          b.home = c.borrow;
          return b;
        }
        var own = copyOf(c);
        if (also[hid + '/' + c.id]) own.alsoIn = also[hid + '/' + c.id].slice();
        return own;
      });
      halls[hid] = out;
    });
    return { order: order, halls: halls };
  }

  // Problems across halls: each hall's own (prefixed with its id), plus a card id owned by two
  // halls — a shared card must be borrowed, so ?card=<id> always names one thing.
  function atlasProblems(atlas) {
    if (!atlas || !atlas.order || !atlas.order.length) return ['no halls'];
    var p = [], owner = {};
    atlas.order.forEach(function (hid) {
      var h = atlas.halls[hid];
      hallProblems(h).forEach(function (m) { p.push(hid + ': ' + m); });
      (h.cards || []).forEach(function (c) {
        if (!c || c.home || c.borrow) return;
        if (owner[c.id]) p.push('card ' + c.id + ' is owned by both ' + owner[c.id] + ' and ' + hid + ': borrow it instead');
        else owner[c.id] = hid;
      });
    });
    return p;
  }

  // --- URL = state ------------------------------------------------------------
  // ?hall=<id>&lang=zh&card=<id>. The first hall is the default and stays out of the URL, so every
  // link from before there were halls (?lang=zh&card=fajiu) still opens the same view. A card-only
  // link to a card another hall owns opens that hall. Unknown values fall back safely.
  function parseState(search, atlas) {
    var q = {};
    String(search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      try {
        q[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      } catch (e) { /* malformed escape: skip this pair */ }
    });
    var order = atlas && atlas.order || [];
    var cardIn = function (hid) { return index(atlas.halls[hid])[q.card]; };
    var hall = order.indexOf(q.hall) !== -1 ? q.hall : null;
    if (!hall && q.card && !cardIn(order[0])) {
      hall = order.filter(function (hid) { var c = cardIn(hid); return c && !c.home; })[0] || null;
    }
    hall = hall || order[0] || null;
    return {
      hall: hall,
      lang: q.lang === 'zh' ? 'zh' : 'en',
      card: hall && q.card && cardIn(hall) ? q.card : null
    };
  }

  function stateToSearch(state, atlas) {
    var parts = [];
    var dflt = atlas && atlas.order ? atlas.order[0] : null;
    if (state.hall && state.hall !== dflt) parts.push('hall=' + encodeURIComponent(state.hall));
    if (state.lang === 'zh') parts.push('lang=zh');
    if (state.card) parts.push('card=' + encodeURIComponent(state.card));
    return parts.length ? '?' + parts.join('&') : '';
  }

  // --- render -----------------------------------------------------------------
  var SVGNS = 'http://www.w3.org/2000/svg';

  function el(doc, tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function sv(doc, tag, attrs) {
    var e = doc.createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    return e;
  }
  function fmtAt(at) {
    var lat = Math.abs(at[1]).toFixed(2) + '°' + (at[1] >= 0 ? 'N' : 'S');
    var lon = Math.abs(at[0]).toFixed(2) + '°' + (at[0] >= 0 ? 'E' : 'W');
    return lat + ' ' + lon;
  }

  var UI = {
    countries: { en: 'Countries and regions', zh: '國家與地區' },
    seas: { en: 'Seas', zh: '海' },
    myth: { en: 'A myth that still lives here', zh: '仍在身邊的神話' },
    check: { en: 'Check it', zh: '查證' },
    coasts: { en: 'Coasts', zh: '海岸' },
    linked: { en: 'Linked', zh: '相連' },
    alsoIn: { en: 'Also in: ', zh: '亦見於：' },
    hall: { en: ' hall', zh: '館' }
  };

  // Which map marker lights up for a card (a myth lights its real place).
  function markerFor(card, byId) {
    if (!card) return null;
    if (card.kind !== 'myth') return card.id;
    var place = (card.links || []).filter(function (id) { return byId[id] && byId[id].kind === 'place'; })[0];
    return place || null;
  }

  function renderMap(doc, hall, land, state, lang, onSelect) {
    var byId = index(hall), V = makeView(hall.view);
    var svg = sv(doc, 'svg', { viewBox: '0 0 ' + V.width + ' ' + V.height, role: 'img', 'aria-label': hall.mapAlt[lang], class: 'hall-map' });
    svg.appendChild(sv(doc, 'rect', { x: 0, y: 0, width: V.width, height: V.height, class: 'm-sea' }));
    var lit = markerFor(byId[state.card], byId);
    var litCountry = byId[lit] && byId[lit].kind === 'country' ? byId[lit].iso : null;
    (land || []).forEach(function (c) {
      var cls = 'm-land' + (c.hall ? ' m-hall' : '') + (litCountry && c.iso === litCountry ? ' m-lit' : '');
      svg.appendChild(sv(doc, 'path', { d: c.d, class: cls }));
    });
    hall.cards.forEach(function (c) {
      if (c.kind !== 'sea') return;
      var xy = project(hall.view, c.at[0], c.at[1]);
      var t = sv(doc, 'text', { x: xy[0].toFixed(1), y: xy[1].toFixed(1), class: 'm-sealabel' + (lit === c.id ? ' m-on' : ''), 'text-anchor': 'middle', 'data-card': c.id });
      t.textContent = c.short ? c.short[lang] : c.name[lang];
      t.addEventListener('click', function () { onSelect(c.id); });
      svg.appendChild(t);
    });
    hall.cards.forEach(function (c) {
      if (c.kind !== 'country' && c.kind !== 'place') return;
      var xy = project(hall.view, c.at[0], c.at[1]);
      var g = sv(doc, 'g', { class: 'm-pin m-' + c.kind + (lit === c.id ? ' m-on' : ''), 'data-card': c.id, tabindex: '0', role: 'button', 'aria-label': c.name[lang] });
      if (c.kind === 'place') {
        var s = 6;
        g.appendChild(sv(doc, 'path', { d: 'M' + xy[0].toFixed(1) + ' ' + (xy[1] - s).toFixed(1) + 'l' + s + ' ' + s + 'l-' + s + ' ' + s + 'l-' + s + ' -' + s + 'Z' }));
      } else {
        g.appendChild(sv(doc, 'circle', { cx: xy[0].toFixed(1), cy: xy[1].toFixed(1), r: 4 }));
      }
      var left = c.mapLabel === 'left';
      var t = sv(doc, 'text', { x: (xy[0] + (left ? -9 : 9)).toFixed(1), y: (xy[1] + 4).toFixed(1), 'text-anchor': left ? 'end' : 'start' });
      t.textContent = c.short ? c.short[lang] : c.name[lang];
      g.appendChild(t);
      g.addEventListener('click', function () { onSelect(c.id); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelect(c.id); } });
      svg.appendChild(g);
    });
    return svg;
  }

  // `halls` (optional) maps hall id -> hall, to name the other halls a shared card lives in.
  function renderCard(doc, card, byId, state, lang, onSelect, halls) {
    var art = el(doc, 'article', 'hcard hcard-' + card.kind + (state.card === card.id ? ' is-on' : ''));
    art.id = 'card-' + card.id;
    art.setAttribute('data-card', card.id);
    art.setAttribute('data-label', card.label);
    if (state.card === card.id) art.setAttribute('aria-current', 'true');
    var head = el(doc, 'div', 'hcard-head');
    var h = el(doc, 'h4', null, card.name[lang]);
    var pill = el(doc, 'span', 'pill ' + LABELS[card.label].cls, LABELS[card.label][lang]);
    head.appendChild(h); head.appendChild(pill);
    art.appendChild(head);
    var where = el(doc, 'p', 'hcard-where', card.where[lang]);
    if (card.at && card.kind !== 'sea') where.appendChild(el(doc, 'span', 'coord', (card.approx ? ' ≈ ' : ' · ') + fmtAt(card.at)));
    art.appendChild(where);
    art.appendChild(el(doc, 'p', 'hcard-body' + (card.kind === 'myth' ? ' is-classic' : ''), card.body[lang]));
    var refs = (card.seas || []).map(function (id) { return [UI.coasts, id]; })
      .concat((card.links || []).map(function (id) { return [UI.linked, id]; }));
    var others = (card.home ? [card.home] : []).concat(card.alsoIn || [])
      .filter(function (hid) { return halls && halls[hid] && hid !== state.hall; });
    if (refs.length || others.length) {
      var rel = el(doc, 'div', 'hcard-rel');
      refs.forEach(function (r) {
        var b = el(doc, 'button', 'chip', byId[r[1]].name[lang]);
        b.setAttribute('type', 'button');
        b.setAttribute('data-go', r[1]);
        b.setAttribute('aria-label', r[0][lang] + ': ' + byId[r[1]].name[lang]);
        b.addEventListener('click', function () { onSelect(r[1], true); });
        rel.appendChild(b);
      });
      // Cross-hall link: the same card, seen from the other hall's map.
      others.forEach(function (hid) {
        var b = el(doc, 'button', 'chip chip-hall', UI.alsoIn[lang] + halls[hid].name[lang] + UI.hall[lang]);
        b.setAttribute('type', 'button');
        b.setAttribute('data-go', card.id);
        b.setAttribute('data-hall', hid);
        b.addEventListener('click', function () { onSelect(card.id, true, hid); });
        rel.appendChild(b);
      });
      art.appendChild(rel);
    }
    var src = el(doc, 'p', 'hcard-src');
    src.appendChild(el(doc, 'span', 'src-k', UI.check[lang] + ': '));
    card.sources.forEach(function (s, i) {
      if (i) src.appendChild(doc.createTextNode(' · '));
      var a = el(doc, 'a', null, s.title);
      a.setAttribute('href', s.url);
      a.setAttribute('rel', 'noopener');
      a.setAttribute('target', '_blank');
      src.appendChild(a);
    });
    art.appendChild(src);
    art.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.tagName && /^(A|BUTTON)$/.test(t.tagName)) return;
      onSelect(card.id);
    });
    return art;
  }

  // Render `hall` into mounts {map, cards}. Only valid cards are shown; invalid ones are
  // reported through `problems` so the page can say so instead of failing silently.
  // onSelect(cardId, scroll, hallId?) — hallId is set when a chip jumps to another hall.
  function render(doc, mounts, hall, land, state, onSelect, halls) {
    var lang = state.lang;
    var problems = hallProblems(hall);
    while (mounts.map.firstChild) mounts.map.removeChild(mounts.map.firstChild);
    while (mounts.cards.firstChild) mounts.cards.removeChild(mounts.cards.firstChild);
    if (viewProblems(hall && hall.view).length || !hall || !Array.isArray(hall.cards)) return problems;
    var byId = index(hall), view = makeView(hall.view);
    mounts.map.appendChild(renderMap(doc, hall, land, state, lang, onSelect));
    [['country', UI.countries], ['sea', UI.seas], ['myth', UI.myth]].forEach(function (grp) {
      var cards = hall.cards.filter(function (c) {
        return c && (grp[0] === 'myth' ? (c.kind === 'myth' || c.kind === 'place') : c.kind === grp[0]) &&
          cardProblems(c, byId, view).length === 0;
      });
      if (!cards.length) return;
      var sec = el(doc, 'div', 'hgroup hgroup-' + grp[0]);
      sec.appendChild(el(doc, 'h3', null, grp[1][lang]));
      var grid = el(doc, 'div', 'hgrid');
      cards.forEach(function (c) { grid.appendChild(renderCard(doc, c, byId, state, lang, onSelect, halls)); });
      sec.appendChild(grid);
      mounts.cards.appendChild(sec);
    });
    return problems;
  }

  var api = {
    LABELS: LABELS, KINDS: KINDS, makeView: makeView, project: project,
    cardProblems: cardProblems, hallProblems: hallProblems,
    resolveHalls: resolveHalls, atlasProblems: atlasProblems,
    parseState: parseState, stateToSearch: stateToSearch, render: render, markerFor: markerFor
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OpenEarthHall = api;
})(this);
