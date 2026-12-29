// OpenEarth — coverage burn 2026-12-14 (second pass): the inlined Dawn Analytics module and its
// site wiring, run from the real index.html in a sandbox (fake storage, fake network, no real send).
// Run through test.js (`node test.js`), which passes its `ok` and `known` in.
// What is pinned here is what this PAGE promises its visitors: no query string (the chosen card)
// leaves the page, no IP / person profile, Do-Not-Track and opt-out send nothing, and a blocked
// storage or network never breaks the page. The module's own guardrail tests live in its canonical
// repo; these prove the copy inlined HERE still keeps them, wired the way this page wires it.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

module.exports = function (ok, known) {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const DA_SRC = scripts.find(s => /Dawn Game Analytics/.test(s));
  ok(!!DA_SRC && /window\.DA\s*=/.test(DA_SRC) && /DA\.init\(/.test(DA_SRC), 'analytics: the module and its site wiring are inlined in index.html');
  if (!DA_SRC) return;

  const PAGE = 'https://openearth.dawnstudio.app';
  // Boot the analytics <script> as a visitor landing on `search`.
  function boot(opts = {}) {
    const store = opts.store || {};
    const beacons = [], fetches = [], intervals = [], cleared = [];
    const winL = {}, docL = {};
    const on = (L) => (t, f) => { (L[t] = L[t] || []).push(f); };
    const localStorage = opts.noStorage ? null : {
      getItem: k => { if (opts.storageThrows) throw new Error('SecurityError'); return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: (k, v) => { if (opts.storageThrows) throw new Error('QuotaExceededError'); store[k] = String(v); },
      removeItem: k => { if (opts.storageThrows) throw new Error('SecurityError'); delete store[k]; }
    };
    class Blob { constructor(parts, o) { this.text = parts.join(''); this.type = o && o.type; } }
    const navigator = { doNotTrack: opts.dnt || null };
    if (!opts.noBeacon) navigator.sendBeacon = (url, blob) => { if (opts.beaconThrows) throw new Error('beacon blocked'); beacons.push({ url, body: JSON.parse(blob.text), type: blob.type }); return opts.beaconRefused ? false : true; };
    const fetch = (url, o) => {
      if (opts.fetchThrows) throw new TypeError('fetch blocked');
      fetches.push({ url, o, body: JSON.parse(o.body) });
      return Promise.reject(new TypeError('offline'));
    };
    const search = opts.search == null ? '?lang=zh&card=fajiu' : opts.search;
    const ctx = {
      navigator, fetch, Blob, URL, JSON, Math, Date, String, Object, parseInt, Error, TypeError, Promise,
      crypto: { randomUUID: () => 'uuid-' + (++ctx._n) }, _n: 0,
      innerWidth: opts.width || 1280,
      location: { href: PAGE + '/' + search, origin: PAGE, host: 'openearth.dawnstudio.app', pathname: '/', search, hash: '' },
      document: { documentElement: { lang: opts.lang || 'zh-Hant' }, visibilityState: 'visible', addEventListener: on(docL) },
      addEventListener: on(winL),
      setInterval: (f, ms) => { intervals.push([f, ms]); return intervals.length; },
      clearInterval: id => cleared.push(id)
    };
    if (localStorage) ctx.localStorage = localStorage;
    ctx.window = ctx;
    vm.createContext(ctx);
    let threw = null;
    try { vm.runInContext(DA_SRC, ctx, { filename: 'index.html#analytics' }); } catch (e) { threw = e; }
    const DA = ctx.DA;
    const sent = () => beacons.concat(fetches).flatMap(b => b.body.batch);
    const names = () => sent().map(e => e.event);
    const fireDoc = (t, ev) => (docL[t] || []).forEach(f => f(ev));
    const fireWin = (t, ev) => (winL[t] || []).forEach(f => f(ev));
    return { ctx, DA, store, beacons, fetches, intervals, cleared, threw, sent, names, fireDoc, fireWin, winL };
  }

  // --- a healthy visit -------------------------------------------------------------
  {
    const v = boot();
    ok(!v.threw && v.DA && v.DA._state.enabled, 'analytics: a normal visit starts collection without throwing');
    ok(v.beacons.length === 0, 'analytics: nothing is sent during page load (events are batched)');
    ok(v.intervals.length === 1 && v.intervals[0][1] === 5000, 'analytics: one 5 s flush timer, no more');
    v.DA.flush();
    ok(v.beacons.length === 1 && v.beacons[0].url === 'https://us.i.posthog.com/batch/' && v.beacons[0].type === 'application/json', 'analytics: one batch goes by sendBeacon to the PostHog batch endpoint');
    ok(v.names().join() === 'session_start,pageview', 'analytics: a first visit sends session_start then pageview: ' + v.names().join());
    const evs = v.sent();
    ok(evs.every(e => e.properties.game === 'openearth' && e.properties.product_type === 'site'), 'analytics: every event names the product openearth, type site');
    ok(evs.every(e => e.properties.$ip === '0.0.0.0' && e.properties.$geoip_disable === true && e.properties.$process_person_profile === false),
      'analytics: every event blanks the IP, disables GeoIP and makes no person profile');
    const anon = v.store['dawn-anon-id'];
    ok(!!anon && evs.every(e => e.distinct_id === anon), 'analytics: the only identity sent is the random anonymous id kept in localStorage');
    ok(evs.find(e => e.event === 'pageview').properties.page === '/', 'analytics: pageview carries the path only');
    const raw = JSON.stringify(v.beacons);
    ok(!/fajiu|card=|\?lang/.test(raw), 'analytics: the URL query (the chosen card and language link) never leaves the page');
    ok(evs.every(e => e.properties.lang === 'zh-Hant' && e.properties.platform === 'desktop'), 'analytics: lang and platform come from the page, not the URL');
    v.DA.flush();
    ok(v.beacons.length === 1, 'analytics: flushing an empty queue sends nothing');
  }

  // --- returning visitor -----------------------------------------------------------
  {
    const store = { 'dawn-anon-id': 'old-id', 'dawn-last-visit': String(Date.now() - 3 * 86400000 - 1000) };
    const v = boot({ store });
    v.DA.flush();
    const rv = v.sent().find(e => e.event === 'return_visit');
    ok(rv && rv.properties.days_since_last === 3 && rv.properties.is_returning === true && rv.distinct_id === 'old-id', 'analytics: a returning visitor keeps the same anonymous id and reports days since last visit');
  }

  // --- the visitor said no ---------------------------------------------------------
  for (const [label, opts] of [['Do-Not-Track', { dnt: '1' }], ['an earlier opt-out', { store: { 'dawn-analytics-off': '1' } }]]) {
    const v = boot(opts);
    v.DA.track('pageview', { page: '/' }); v.DA.flush();
    v.fireWin('pagehide', {}); v.fireWin('error', { message: 'x', error: new Error('x') });
    ok(!v.threw && v.beacons.length === 0 && v.fetches.length === 0, 'analytics: with ' + label + ' nothing is ever sent');
    ok(!v.store['dawn-anon-id'] && v.intervals.length === 0, 'analytics: with ' + label + ' no id is stored and no timer runs');
  }
  {
    const v = boot();
    v.DA.setOptOut(true);
    ok(v.names().join() === 'session_start,pageview,analytics_optout', 'analytics: opting out sends what was queued plus one last analytics_optout: ' + v.names().join());
    ok(v.store['dawn-analytics-off'] === '1' && !v.store['dawn-anon-id'] && v.cleared.length === 1, 'analytics: opting out forgets the id, remembers the choice and stops the timer');
    const n = v.beacons.length;
    v.DA.track('cta_click', { cta_id: 'x' }); v.DA.flush(); v.fireWin('pagehide', {});
    ok(v.beacons.length === n, 'analytics: after opting out nothing more is sent, not even session_end');
    v.DA.setOptOut(false);
    ok(!('dawn-analytics-off' in v.store), 'analytics: opting back in clears the stored choice');
  }
  {
    const v = boot();
    const oldId = v.store['dawn-anon-id'], oldSession = v.DA._state.sessionId;
    const id = v.DA.resetId();
    ok(!!oldId && !!id && id !== oldId && v.store['dawn-anon-id'] === id && v.DA._state.sessionId !== oldSession, 'analytics: resetting the anonymous id stores a new id and starts a new session');
    ok(v.sent().length === 2 && v.sent().every(e => e.distinct_id === oldId), 'analytics: what was queued before the reset goes out under the old id');
    const n = v.sent().length;
    v.DA.track('cta_click', { cta_id: 'x' }); v.DA.flush();
    const after = v.sent().slice(n);
    ok(after.length === 1 && after[0].distinct_id === id && !JSON.stringify(after).includes(oldId), 'analytics: after the reset the old id is never sent again');
  }
  {
    const v = boot({ dnt: '1', store: { 'dawn-anon-id': 'old' } });
    ok(v.DA.resetId() === '' && !('dawn-anon-id' in v.store) && v.sent().length === 0, 'analytics: a reset while collection is off forgets the id, makes no new one and sends nothing');
  }
  {
    const v = boot();
    v.fireDoc('visibilitychange', {});
    ok(v.beacons.length === 0, 'analytics: coming back to the tab sends nothing by itself');
    v.ctx.document.visibilityState = 'hidden'; v.fireDoc('visibilitychange', {});
    ok(v.names().join() === 'session_start,pageview' && v.DA._state.enabled, 'analytics: hiding the tab sends what is queued (mobile may never fire pagehide) and the session goes on');
  }
  // The module header says "Settings opt-out toggle must call DA.setOptOut" and the page comment says
  // "opt-out in footer/settings", but nothing on the page calls it: only Do-Not-Track turns collection
  // off. The footer's Privacy link is on dawnstudio.app, another origin, so it cannot set this flag.
  {
    const outside = html.replace(DA_SRC, '');
    known(/setOptOut\s*\(/.test(outside) || /DA\.setOptOut\s*\(\s*(true|!)/.test(DA_SRC.split('landing/site minimal set')[1] || ''),
      'analytics: the page offers a way to opt out (DA.setOptOut is never called from index.html; the comment promises a footer/settings toggle)');
  }

  // --- the page must survive blocked storage or network ----------------------------
  {
    const v = boot({ storageThrows: true });
    ok(!v.threw && v.DA, 'analytics: storage that throws (Safari private, blocked cookies) does not break the page');
    v.DA.flush();
    ok(v.beacons.length === 1 && v.sent().every(e => typeof e.distinct_id === 'string' && e.distinct_id), 'analytics: with no storage it still counts the visit with a one-off id');
  }
  {
    const v = boot({ noStorage: true });
    ok(!v.threw && v.DA, 'analytics: no localStorage at all does not break the page');
  }
  {
    const v = boot({ beaconRefused: true });
    v.DA.flush();
    ok(v.fetches.length === 1 && v.fetches[0].o.keepalive === true && v.fetches[0].o.method === 'POST', 'analytics: a refused beacon falls back to a keepalive POST');
  }
  {
    const v = boot({ noBeacon: true, fetchThrows: true });
    let err = null; try { v.DA.flush(); v.fireWin('pagehide', {}); } catch (e) { err = e; }
    ok(!err, 'analytics: no sendBeacon and a fetch that throws (blocker) never throw into the page');
  }
  {
    const v = boot({ beaconThrows: true });
    let err = null; try { v.DA.flush(); } catch (e) { err = e; }
    ok(!err && v.fetches.length === 1, 'analytics: a beacon that throws falls back to fetch');
  }

  // --- what the site wiring tracks -------------------------------------------------
  {
    const v = boot();
    const click = target => v.fireDoc('click', { target });
    const link = href => ({ getAttribute: () => null, parentNode: v.ctx.document, closest: () => ({ href }) });
    click(link('https://en.wikipedia.org/wiki/Mount_Fajiu?x=secret#y'));
    click(link(PAGE + '/?card=japan'));
    click(link('/halls/east-asia.js'));
    let err = null; try { click(link('http://[bad')); click({}); click(null); } catch (e) { err = e; }
    v.DA.flush();
    const out = v.sent().filter(e => e.event === 'outbound');
    ok(out.length === 1 && out[0].properties.dest === 'en.wikipedia.org', 'analytics: a source link out sends only the destination host');
    ok(!/Mount_Fajiu|secret|card=japan/.test(JSON.stringify(v.beacons)), 'analytics: outbound never sends the link path or query');
    ok(!err, 'analytics: odd click targets (bad href, no element) never throw');
    const btn = { getAttribute: k => k === 'data-cta' ? 'hall-switch' : null, parentNode: null, closest: () => null };
    const inner = { getAttribute: () => null, parentNode: btn, closest: () => null };
    click(inner); v.DA.flush();
    ok(v.sent().filter(e => e.event === 'cta_click').map(e => e.properties.cta_id).join() === 'hall-switch', 'analytics: a click inside a data-cta element counts once for that element');
  }
  {
    const v = boot();
    v.DA.track('x', { $set: { email: 'a@b.co' }, $ip: '1.2.3.4', $process_person_profile: true, ok: 1 });
    v.DA.flush();
    const p = v.sent().find(e => e.event === 'x').properties;
    ok(p.ok === 1 && !('$set' in p) && p.$ip === '0.0.0.0' && p.$process_person_profile === false, 'analytics: caller props cannot set $-keys (no IP, person or identify smuggling)');
  }
  {
    const v = boot();
    for (let i = 0; i < 8; i++) v.DA.track('t' + i);
    ok(v.beacons.length === 1 && v.sent().length === 10, 'analytics: a full queue of 10 flushes at once');
  }
  {
    const v = boot();
    v.fireWin('pagehide', {});
    const end = v.sent().find(e => e.event === 'session_end');
    ok(end && end.properties.duration_bucket === '<60', 'analytics: leaving the page sends session_end with a duration bucket');
    const n = v.beacons.length; v.DA.track('late'); v.DA.flush();
    ok(v.beacons.length === n, 'analytics: nothing is sent after session_end');
  }

  // --- a crash in the hall reaches the error event, scrubbed ------------------------
  // render() can throw on bad hall content (known bugs 4-6, coverage-2026-12-14.md); the page has no
  // try/catch, so this error event is the only trace the owner gets. It must carry no visitor data.
  {
    const v = boot();
    v.DA.flush(); const n0 = v.sent().length;
    const fire = (message, filename, lineno) => v.fireWin('error', { message, filename, lineno, colno: 9, error: new TypeError(message.replace(/^Uncaught TypeError: /, '')) });
    fire("Uncaught TypeError: Cannot read properties of null (reading 'kind')", PAGE + '/hall.js?v=2#x', 262);
    fire("Uncaught TypeError: Cannot read properties of null (reading 'kind')", PAGE + '/hall.js?v=2#x', 262);
    const errs = () => v.sent().slice(n0).filter(e => e.event === 'error');
    ok(errs().length === 1, 'analytics: a hall crash sends one error event, the same error once');
    const e = errs()[0] && errs()[0].properties;
    ok(e && e.source === '/hall.js' && e.line === 262 && e.page_path === '/' && e.error_kind === 'error', 'analytics: the error names the file (no query) and line: ' + (e && e.source + ':' + e.line));
    ok(e && !/'kind'/.test(e.message) && /Cannot read properties of null/.test(e.message), 'analytics: quoted text is scrubbed from the error message: ' + (e && e.message));
    fire('Bad card for visitor@example.com id 1234567 at ' + PAGE + '/?card=fajiu&lang=zh', PAGE + '/index.html', 1);
    const e2 = errs()[1] && errs()[1].properties;
    ok(e2 && !/visitor@example\.com|1234567|card=fajiu/.test(e2.message), 'analytics: e-mails, long numbers and URL queries are scrubbed: ' + (e2 && e2.message));
    for (let i = 0; i < 10; i++) fire('boom ' + i, PAGE + '/hall.js', 100 + i);
    ok(errs().length === 5, 'analytics: at most 5 error events per page load: ' + errs().length);
    v.fireWin('error', { type: 'error' }); // a failed <img>/<script> load is a bare Event, not a JS error
    ok(errs().length === 5, 'analytics: a resource load failure is not reported as a JS error');
  }
  {
    const v = boot();
    v.fireWin('unhandledrejection', { reason: { name: 'Error', message: 'hall south-east-asia failed' } });
    v.fireWin('unhandledrejection', { get reason() { throw new Error('getter'); } });
    const rej = v.sent().filter(e => e.event === 'error' && e.properties.error_kind === 'rejection');
    ok(rej.length === 2 && rej[0].properties.message === 'Error: hall south-east-asia failed' && rej[1].properties.message === 'unreadable rejection',
      'analytics: unhandled rejections are reported, even one whose reason cannot be read');
  }
  {
    const v = boot();
    ok((v.winL.error || []).length === 1 && (v.winL.unhandledrejection || []).length === 1 && (v.winL.pagehide || []).length === 1,
      'analytics: listeners are added once each (never assigned over window.onerror)');
  }
};
