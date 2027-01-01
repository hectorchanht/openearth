// OpenEarth — coverage burn 2026-12-14 (fourth pass): the CI tooling and the shared Dawn chrome.
// Run through test.js (`node test.js`), which passes its `ok` in. Known bugs go through `known`.
// 1. scripts/dawn-chrome.mjs is the CI gate for the shared header/footer. Its one promise is
//    "never a silent pass". It was never run in a test (it fetches from dawnstudio.app), so the
//    wrapper is run here with fetch stubbed through `node --import`: nothing leaves the machine.
// 2. The page script depends on the chrome block (#b-en / #b-zh live in the shared header), and the
//    chrome block is generated from dawn-chrome.json. Checked offline against each other.
// 3. .smoke/check-site.py is a vendored byte-identical copy; RESULTS.md records its MD5.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

module.exports = function (ok, known) {
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

  // --- 1. the dawn-chrome wrapper, run against a stubbed fetch ------------------------
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'oe-chrome-test-'));
  const stub = path.join(scratch, 'stub-fetch.mjs');
  fs.writeFileSync(stub, [
    "globalThis.fetch = async (url, opts) => {",
    "  process.env.OE_SEEN_URL = String(url);",
    "  const st = Number(process.env.OE_STATUS || 200);",
    "  return { ok: st >= 200 && st < 300, status: st, text: async () => process.env.OE_BODY || '' };",
    "};"
  ].join('\n'));
  // the wrapper's temp copies go to a private TMPDIR, so other processes on the machine cannot race the leak check
  const tmp = path.join(scratch, 'tmp'); fs.mkdirSync(tmp);
  function wrap(cmd, body, status) {
    const r = spawnSync(process.execPath, ['--import', 'file://' + stub, path.join(__dirname, 'scripts/dawn-chrome.mjs')].concat(cmd ? [cmd] : []),
      { encoding: 'utf8', env: Object.assign({}, process.env, { OE_BODY: body || '', OE_STATUS: String(status || 200), TMPDIR: tmp, TMP: tmp, TEMP: tmp }), timeout: 20000 });
    return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
  }
  // a fake component: prints its argv so the wrapper's hand-off can be checked
  const echoArgs = "console.log('ARGS ' + JSON.stringify(process.argv.slice(1)));";
  {
    const r = wrap('check', '', 503);
    ok(r.code === 1 && /cannot fetch https:\/\/dawnstudio\.app\/lib\/dawn-chrome\/v1\/dawn-chrome\.mjs \(HTTP 503\)/.test(r.err),
      'dawn-chrome: a failed fetch fails check with the URL and HTTP status (exit ' + r.code + ')');
  }
  {
    const r = wrap('check', echoArgs + 'process.exit(0);');
    ok(r.code === 1 && /component did not run/.test(r.err), 'dawn-chrome: a component that exits 0 without saying OK fails check (never a silent pass)');
    const args = (r.out.match(/ARGS (.*)/) || [])[1];
    const a = args ? JSON.parse(args) : [];
    ok(a[1] === 'check' && path.resolve(a[2] || '') === path.resolve(__dirname), 'dawn-chrome: the component gets the command and this repo root: ' + args);
    ok(/dawn-chrome-[^/\\]+[/\\]dawn-chrome\.mjs$/.test(a[0] || '') && fs.realpathSync(path.dirname(path.dirname(a[0] || '/x/y'))) === fs.realpathSync(tmp) || false, 'dawn-chrome: the component runs from a fresh temp copy in TMPDIR');
    ok(a[0] && !fs.existsSync(path.dirname(a[0])), 'dawn-chrome: the temp copy is removed after the run');
  }
  {
    const r = wrap('check', "console.log('dawn-chrome: OK (v1)');");
    ok(r.code === 0 && /dawn-chrome: OK \(v1\)/.test(r.out), 'dawn-chrome: a component that says OK passes check, its output forwarded');
  }
  {
    const r = wrap(null, "console.log('ARGS ' + JSON.stringify(process.argv.slice(2))); console.log('dawn-chrome: OK');");
    ok(r.code === 0 && /ARGS \["check"/.test(r.out), 'dawn-chrome: no command means check');
  }
  {
    const r = wrap('check', "console.log('dawn-chrome: OK'); console.error('drift: footer'); process.exit(3);");
    ok(r.code === 3 && /drift: footer/.test(r.err), 'dawn-chrome: a failing component keeps its exit code and stderr, even after printing OK');
  }
  {
    const r = wrap('check', "process.kill(process.pid, 'SIGKILL');");
    ok(r.code === 1, 'dawn-chrome: a component killed by a signal fails check (exit ' + r.code + ')');
  }
  {
    const r = wrap('check', "throw new Error('boom');");
    ok(r.code !== 0 && /boom/.test(r.err), 'dawn-chrome: a component that throws fails check and shows why');
  }
  {
    const r = wrap('sync', "console.log('synced 1 page');");
    ok(r.code === 0 && /synced 1 page/.test(r.out), 'dawn-chrome: sync passes through without needing the OK line');
  }
  const tmpAfter = fs.readdirSync(tmp);
  ok(tmpAfter.length === 0, 'dawn-chrome: no temp folder is left behind after 8 runs (' + tmpAfter.join(', ') + ')');
  fs.rmSync(scratch, { recursive: true, force: true });

  // --- 2. the chrome block in the page vs dawn-chrome.json -----------------------------
  const cfg = JSON.parse(read('dawn-chrome.json'));
  ok(Array.isArray(cfg.pages) && cfg.pages.length > 0 && cfg.pages.every(p => fs.existsSync(path.join(__dirname, p))), 'chrome: every page in dawn-chrome.json exists');
  cfg.pages.forEach(p => {
    const html = read(p);
    const marks = [...html.matchAll(/<!--(\/?)dawn-chrome:([a-z]+)-->/g)].map(m => (m[1] ? '/' : '') + m[2]);
    ok(marks.join() === 'style,/style,header,/header,footer,/footer', p + ': chrome markers come in open/close pairs, once each, in order: ' + marks.join());
    const block = k => (html.match(new RegExp('<!--dawn-chrome:' + k + '-->([\\s\\S]*?)<!--/dawn-chrome:' + k + '-->')) || [])[1] || '';
    const header = block('header'), footer = block('footer');
    ok(header.includes(cfg.header.actions), p + ': header actions are the ones in dawn-chrome.json (synced)');
    // the page script binds these ids; a chrome sync that drops them would break setLang at load
    ['b-en', 'b-zh'].forEach(id => ok((header.match(new RegExp('id="' + id + '"', 'g')) || []).length === 1 && (html.match(new RegExp('id="' + id + '"', 'g')) || []).length === 1,
      p + ': #' + id + ' (bound by the page script) is in the shared header, exactly once on the page'));
    ok(header.includes('href="' + cfg.brand.href + '"') && header.includes('src="' + cfg.brand.logo + '"') && header.includes('>' + cfg.brand.name + '<'),
      p + ': header brand (name, logo, link) matches dawn-chrome.json');
    ok(fs.existsSync(path.join(__dirname, cfg.brand.logo)), 'chrome: the brand logo file exists');
    const style = '--dawn-accent:' + cfg.accent + ';--dawn-max:' + cfg.maxWidth + ';--dawn-pad:' + cfg.inset + ';--dawn-line:' + cfg.line;
    ok(header.includes('style="' + style + '"') && footer.includes('style="' + style + '"'), p + ': header and footer carry the accent, width, inset and line from dawn-chrome.json');
    ok(/<strong>OpenEarth<\/strong>/.test(footer) && /href="https:\/\/dawnstudio\.app\/privacy"/.test(footer), p + ': footer names the product and links privacy');
    ok(html.indexOf('<!--/dawn-chrome:header-->') < html.indexOf('<main') && html.indexOf('</main>') < html.indexOf('<!--dawn-chrome:footer-->'),
      p + ': the page content sits between the shared header and footer');
  });

  // --- 3. the vendored smoke check -------------------------------------------------------
  const smoke = fs.readFileSync(path.join(__dirname, '.smoke/check-site.py'));
  const recorded = (read('.smoke/RESULTS.md').match(/MD5 `([0-9a-f]{32})`/) || [])[1];
  ok(!!recorded && crypto.createHash('md5').update(smoke).digest('hex') === recorded,
    'smoke: .smoke/check-site.py is still the vendored copy RESULTS.md records (MD5 ' + recorded + '); edit the canonical one in dawn-test-kit');
  const wf = read('.github/workflows/smoke.yml');
  ok(/python3 \.smoke\/check-site\.py/.test(wf) && /schedule:/.test(wf) && /cron:/.test(wf), 'smoke: the workflow runs the vendored script on push and daily');
  const test = read('.github/workflows/test.yml');
  ok(/node test\.js/.test(test) && /node scripts\/dawn-chrome\.mjs check/.test(test), 'ci: the test workflow runs node test.js and the chrome check');
};
