// OpenEarth — coverage burn 2026-12-28: what the live site serves, and what it must not.
// Run through test.js (`node test.js`), which passes its `ok` in. Known bugs go through `known`.
// Cloudflare Pages uploads the whole repo. _routes.json `exclude` is the allowlist served directly;
// every other path runs functions/_middleware.js, which must answer 404. A mistake here either
// blanks the site or publishes tests, audits and workflows. CI checks it with a tool fetched from
// the network; here the real middleware source is run offline against the files git tracks.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

module.exports = async function (ok) {
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const routes = JSON.parse(read('_routes.json'));
  const config = JSON.parse(read('dawn-publish.json'));
  const ORIGIN = 'https://openearth.dawnstudio.app';

  // Node 20 (CI) cannot import JSON the way the Pages bundler does, so the two imports are handed in.
  const src = read('functions/_middleware.js');
  const body = src
    .replace("import routes from '../_routes.json';", '')
    .replace("import config from '../dawn-publish.json';", '')
    .replace(/^export /gm, '');
  ok(!/^\s*(import|export)\b/m.test(body) && /^export const onRequest = publish;/m.test(src), 'publish: the middleware exports onRequest and imports only the two JSON files');
  function load(cfg) {
    return vm.runInNewContext('(function (routes, config, URL, Response) {' + body + '\nreturn { isPublic, onRequest }; })')(routes, cfg || config, URL, Response);
  }
  const { isPublic, onRequest } = load();

  // Cloudflare's own step: an excluded path never reaches the function.
  const direct = p => routes.exclude.some(r => (r.endsWith('*') ? p.startsWith(r.slice(0, -1)) : p === r));

  // --- the allowlist itself ----------------------------------------------------------
  ok(routes.version === 1 && routes.include.join() === '/*', 'publish: every path not on the allowlist runs the middleware');
  ok(routes.include.length + routes.exclude.length <= 100 && routes.include.concat(routes.exclude).every(r => r.startsWith('/') && r.length <= 100),
    'publish: _routes.json is within the Cloudflare limits (100 rules, 100 characters each)');
  ok(!routes.exclude.includes('/*') && routes.exclude.filter(r => r.includes('*')).join() === '/halls/*', 'publish: the only wildcard on the allowlist is /halls/*');
  ok(new Set(routes.exclude).size === routes.exclude.length, 'publish: no allowlist rule is written twice');

  // --- every file in the repo is either site or not ----------------------------------
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: __dirname, encoding: 'utf8' }).split('\0').filter(Boolean);
  const served = tracked.filter(f => direct('/' + f) || isPublic('/' + f));
  const SITE = f => ['index.html', '404.html', 'hall.js', 'sw.js', 'dawn-chrome.json', 'site.webmanifest', 'favicon.ico', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'og.png'].includes(f) ||
    /^halls\/(index|[a-z-]+)\.js$/.test(f);
  const leaked = served.filter(f => !SITE(f)), missing = tracked.filter(f => SITE(f) && !served.includes(f));
  ok(leaked.length === 0, 'publish: no repo-only file is served (' + leaked.join() + ')');
  ok(missing.length === 0, 'publish: every site file is served (' + missing.join() + ')');
  ok(routes.exclude.filter(r => !r.includes('*')).every(r => r === '/' || tracked.includes(r.slice(1)) || tracked.includes(r.slice(1) + '.html')),
    'publish: every allowlist rule points at a file that exists');

  // --- everything the pages ask for is on it -----------------------------------------
  const manifest = JSON.parse(read('site.webmanifest'));
  const refs = new Set((manifest.icons || []).map(i => new URL(i.src, ORIGIN + '/').pathname));
  ['index.html', '404.html'].forEach(f => {
    for (const m of read(f).matchAll(/<[a-z][^>]*?\s(?:href|src|content)="((?:\/(?!\/)|https:\/\/openearth\.dawnstudio\.app)[^"]*)"/g)) refs.add(new URL(m[1], ORIGIN + '/').pathname);
  });
  const blocked = [...refs].filter(p => !direct(p));
  ok(refs.has('/hall.js') && refs.has('/og.png') && refs.has('/halls/east-asia.js') && blocked.length === 0,
    'publish: every local file the pages use is served directly (' + refs.size + ' checked, blocked: ' + blocked.join() + ')');

  // --- spellings: a published page keeps its Pages redirects, a private file has none -
  ['/', '/index.html', '/index', '/404', '/404.html', '/404/', '/halls/', '/halls/east-asia.js'].forEach(p => ok(isPublic(p) === true, 'publish: ' + p + ' is public'));
  const priv = ['/README.md', '/readme.md', '/README', '/README.md/', '/README.md.html', '/README.md/index.html', '/test.js', '/test', '/_routes.json', '/dawn-publish.json',
    '/functions/_middleware.js', '/functions/', '/.planning/audits/coverage-2026-12-07.md', '/.smoke/check-site.py', '/.github/workflows/test.yml', '/.git/config', '/tools/make-land.js',
    '/scripts/dawn-chrome.mjs', '/README%2Emd', '/hall.js.map', '/hall.json', '/hallsecret.js', '//README.md', '/.env', '/nope'];
  priv.forEach(p => ok(!direct(p) && isPublic(p) === false, 'publish: ' + p + ' is not public'));
  // a dot-dot path under the one wildcard is resolved by URL before it is matched
  ['/halls/../README.md', '/halls/%2e%2e/test.js', '/halls/..\\README.md'].forEach(p => {
    const seen = new URL(ORIGIN + p).pathname;
    ok(!direct(seen) && !isPublic(seen), 'publish: ' + p + ' does not slip through /halls/* (matched as ' + seen + ')');
  });

  // --- the handler --------------------------------------------------------------------
  async function ask(p, opts = {}) {
    const calls = { next: 0, assets: [] };
    const res = await (opts.handler || onRequest)({
      request: { url: ORIGIN + p, method: opts.method || 'GET' },
      env: { ASSETS: { fetch: async u => { calls.assets.push(String(u)); return new Response('NOT FOUND PAGE', { status: 200, headers: { etag: 'x' } }); } } },
      next: () => { calls.next++; return 'ASSET'; }
    });
    return { res, calls };
  }
  for (const p of ['/index.html', '/?lang=zh&card=fajiu', '/index.html?x=/README.md']) {
    const { res, calls } = await ask(p);
    ok(res === 'ASSET' && calls.next === 1 && calls.assets.length === 0, 'publish: ' + p + ' is passed on to the site, once');
  }
  for (const p of ['/README.md', '/test.js', '/nope?ok=/hall.js', '/.planning/audits/coverage-2026-12-07.md']) {
    const { res, calls } = await ask(p);
    ok(res.status === 404 && calls.next === 0, 'publish: ' + p + ' answers 404 and its file is never read');
    ok(calls.assets.join() === ORIGIN + '/404' && await res.text() === 'NOT FOUND PAGE', 'publish: ' + p + ' shows the site\'s own 404 page (query dropped)');
  }
  {
    const { res } = await ask('/README.md');
    const h = k => res.headers.get(k);
    ok(h('content-type') === 'text/html; charset=utf-8' && h('cache-control') === 'no-store' && h('x-content-type-options') === 'nosniff' && h('referrer-policy') === 'strict-origin-when-cross-origin',
      'publish: the 404 is HTML, not cached, with the safety headers');
    const head = (await ask('/README.md', { method: 'HEAD' })).res;
    ok(head.status === 404 && await head.text() === '', 'publish: HEAD gets the same 404 with no body');
    const post = await ask('/README.md', { method: 'POST' });
    ok(post.res.status === 404 && post.calls.next === 0, 'publish: another method does not get round the 404');
  }
  {
    const h = load(Object.assign({}, config, { functions: ['/api/*'] })).onRequest;
    const a = await ask('/api/x', { handler: h }), b = await ask('/apix', { handler: h });
    ok(a.calls.next === 1 && b.res.status === 404, 'publish: a path listed in dawn-publish.json functions is passed on, its neighbours are not');
  }

  // --- the config agrees with the page and CI still gates it --------------------------
  const canon = (read('index.html').match(/<link[^>]*rel="canonical"[^>]*>/) || [''])[0];
  ok(canon.includes('https://' + config.host + '/'), 'publish: dawn-publish.json host is the page\'s canonical host');
  const wf = read('.github/workflows/dawn-publish.yml');
  ok(/dawn-publish\.mjs" check \./.test(wf) && /dawn-publish\.mjs" live \./.test(wf) && /^ {2}push:/m.test(wf) && /^ {2}pull_request:/m.test(wf),
    'publish: CI checks the allowlist on push and pull request, and the live site');
};
