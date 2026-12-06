/* OpenEarth hall core — validates a hall's cards and renders map + cards.
 * Rules (test.js fails if any breaks):
 *  - Every card wears exactly one truth label: fact (事實) or legend (傳說).
 *    Myth cards are always legend; geography (country, sea, place) is always fact.
 *  - Every card carries at least one https source with a title: checkable, not trusted.
 *  - Every cross-reference (a country's seas, a card's links) points at a real card.
 *  - A myth must link to a real place card: the link between legend and fact is the content.
 *  - URL = state: ?lang=zh&card=<id> reproduces exactly what the viewer saw.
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

  // Map view: equirectangular, x squeezed by cos(36°) so East Asia keeps its shape.
  var VIEW = { lon0: 72, lon1: 150, lat0: 17, lat1: 55, width: 800 };
  var PX_LON = VIEW.width / (VIEW.lon1 - VIEW.lon0);
  var PX_LAT = PX_LON / Math.cos(36 * Math.PI / 180);
  VIEW.height = Math.round((VIEW.lat1 - VIEW.lat0) * PX_LAT);

  function project(lon, lat) {
    return [(lon - VIEW.lon0) * PX_LON, (VIEW.lat1 - lat) * PX_LAT];
  }

  function bi(v) {
    return !!v && typeof v === 'object' && typeof v.en === 'string' && v.en.trim() !== '' &&
      typeof v.zh === 'string' && v.zh.trim() !== '';
  }

  function inView(at) {
    return Array.isArray(at) && at.length === 2 && typeof at[0] === 'number' && typeof at[1] === 'number' &&
      at[0] >= VIEW.lon0 && at[0] <= VIEW.lon1 && at[1] >= VIEW.lat0 && at[1] <= VIEW.lat1;
  }

  // Problems with one card; empty list = card may be shown. `byId` resolves references.
  function cardProblems(card, byId) {
    var p = [];
    if (!card || typeof card !== 'object') return ['not an object'];
    if (typeof card.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(card.id)) p.push('id must be lower-case slug');
    if (KINDS.indexOf(card.kind) === -1) p.push('kind must be ' + KINDS.join(', '));
    if (!LABELS.hasOwnProperty(card.label)) p.push('label must be fact or legend');
    else if (KIND_LABEL[card.kind] && card.label !== KIND_LABEL[card.kind]) p.push(card.kind + ' must be labelled ' + KIND_LABEL[card.kind]);
    ['name', 'where', 'body'].forEach(function (k) { if (!bi(card[k])) p.push(k + ' needs en and zh'); });
    if (card.kind !== 'myth' && !inView(card.at)) p.push('at must be [lon, lat] inside the map');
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
    if (!bi(hall.title) || !bi(hall.intro)) p.push('hall needs title and intro in en and zh');
    if (!Array.isArray(hall.cards)) return p.concat('cards must be an array');
    var seen = {};
    hall.cards.forEach(function (c) {
      if (c && seen[c.id]) p.push('duplicate id ' + c.id);
      if (c) seen[c.id] = true;
    });
    var byId = index(hall);
    hall.cards.forEach(function (c, i) {
      cardProblems(c, byId).forEach(function (m) { p.push('card ' + (c && c.id || i) + ': ' + m); });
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

  // --- URL = state ------------------------------------------------------------
  function parseState(search, hall) {
    var q = {};
    String(search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
      var v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      q[k] = v;
    });
    var byId = index(hall);
    return {
      lang: q.lang === 'zh' ? 'zh' : 'en',
      card: byId[q.card] ? q.card : null
    };
  }

  function stateToSearch(state) {
    var parts = [];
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
  function fmtAt(at, lang) {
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
    mapAlt: { en: 'Map of East Asia: countries, seas and Mount Fajiu', zh: '東亞地圖：國家、海與發鳩山' }
  };

  // Which map marker lights up for a card (a myth lights its real place).
  function markerFor(card, byId) {
    if (!card) return null;
    if (card.kind !== 'myth') return card.id;
    var place = (card.links || []).filter(function (id) { return byId[id] && byId[id].kind === 'place'; })[0];
    return place || null;
  }

  function renderMap(doc, hall, land, state, lang, onSelect) {
    var byId = index(hall);
    var svg = sv(doc, 'svg', { viewBox: '0 0 ' + VIEW.width + ' ' + VIEW.height, role: 'img', 'aria-label': UI.mapAlt[lang], class: 'hall-map' });
    svg.appendChild(sv(doc, 'rect', { x: 0, y: 0, width: VIEW.width, height: VIEW.height, class: 'm-sea' }));
    var lit = markerFor(byId[state.card], byId);
    var litCountry = byId[lit] && byId[lit].kind === 'country' ? byId[lit].iso : null;
    (land || []).forEach(function (c) {
      var cls = 'm-land' + (c.hall ? ' m-hall' : '') + (litCountry && c.iso === litCountry ? ' m-lit' : '');
      svg.appendChild(sv(doc, 'path', { d: c.d, class: cls }));
    });
    hall.cards.forEach(function (c) {
      if (c.kind !== 'sea') return;
      var xy = project(c.at[0], c.at[1]);
      var t = sv(doc, 'text', { x: xy[0].toFixed(1), y: xy[1].toFixed(1), class: 'm-sealabel' + (lit === c.id ? ' m-on' : ''), 'text-anchor': 'middle', 'data-card': c.id });
      t.textContent = c.short ? c.short[lang] : c.name[lang];
      t.addEventListener('click', function () { onSelect(c.id); });
      svg.appendChild(t);
    });
    hall.cards.forEach(function (c) {
      if (c.kind !== 'country' && c.kind !== 'place') return;
      var xy = project(c.at[0], c.at[1]);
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

  function renderCard(doc, card, byId, state, lang, onSelect) {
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
    if (card.at && card.kind !== 'sea') where.appendChild(el(doc, 'span', 'coord', (card.approx ? ' ≈ ' : ' · ') + fmtAt(card.at, lang)));
    art.appendChild(where);
    art.appendChild(el(doc, 'p', 'hcard-body' + (card.kind === 'myth' ? ' is-classic' : ''), card.body[lang]));
    var refs = (card.seas || []).map(function (id) { return [UI.coasts, id]; })
      .concat((card.links || []).map(function (id) { return [UI.linked, id]; }));
    if (refs.length) {
      var rel = el(doc, 'div', 'hcard-rel');
      refs.forEach(function (r) {
        var b = el(doc, 'button', 'chip', byId[r[1]].name[lang]);
        b.setAttribute('type', 'button');
        b.setAttribute('data-go', r[1]);
        b.setAttribute('aria-label', r[0][lang] + ': ' + byId[r[1]].name[lang]);
        b.addEventListener('click', function () { onSelect(r[1], true); });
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
  function render(doc, mounts, hall, land, state, onSelect) {
    var lang = state.lang;
    var byId = index(hall);
    var problems = hallProblems(hall);
    while (mounts.map.firstChild) mounts.map.removeChild(mounts.map.firstChild);
    while (mounts.cards.firstChild) mounts.cards.removeChild(mounts.cards.firstChild);
    mounts.map.appendChild(renderMap(doc, hall, land, state, lang, onSelect));
    [['country', UI.countries], ['sea', UI.seas], ['myth', UI.myth]].forEach(function (grp) {
      var cards = hall.cards.filter(function (c) {
        return (grp[0] === 'myth' ? (c.kind === 'myth' || c.kind === 'place') : c.kind === grp[0]) &&
          cardProblems(c, byId).length === 0;
      });
      if (!cards.length) return;
      var sec = el(doc, 'div', 'hgroup hgroup-' + grp[0]);
      sec.appendChild(el(doc, 'h3', null, grp[1][lang]));
      var grid = el(doc, 'div', 'hgrid');
      cards.forEach(function (c) { grid.appendChild(renderCard(doc, c, byId, state, lang, onSelect)); });
      sec.appendChild(grid);
      mounts.cards.appendChild(sec);
    });
    return problems;
  }

  var api = {
    LABELS: LABELS, KINDS: KINDS, VIEW: VIEW, project: project,
    cardProblems: cardProblems, hallProblems: hallProblems,
    parseState: parseState, stateToSearch: stateToSearch, render: render, markerFor: markerFor
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OpenEarthHall = api;
})(this);
