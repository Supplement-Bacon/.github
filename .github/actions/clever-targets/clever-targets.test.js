'use strict';
// Run with: node --test .github/actions/clever-targets
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'clever-targets.js');
const TARGETS = [
  { key: 'back-office', folder: 'apps/back-office', clever_apps: ['back-office'], datadog_service: 'bo' },
  { key: 'webhook', folder: 'apps/webhook', clever_apps: ['webhook-api', 'webhook-worker'], datadog_service: 'wh' },
  { key: 'application', folder: 'apps/application', clever_apps: ['application'], datadog_service: 'app' },
];

function sh(cwd, cmd, args) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, `${cmd} ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

// A throwaway repository and a fake `clever` that answers from <dir>/activity/<name>.json.
function fixture(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'targets-'));
  const bin = path.join(dir, 'bin');
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(dir, 'activity'));
  fs.mkdirSync(repo);
  const which = (c) => spawnSync('sh', ['-c', `command -v ${c}`], { encoding: 'utf8' }).stdout.trim();
  fs.writeFileSync(path.join(bin, 'clever'), `#!/bin/sh
echo "$*" >> "${path.join(dir, 'clever.log')}"
case "$1" in
  link) exit 0 ;;
  activity)
    name=""
    while [ $# -gt 0 ]; do case "$1" in --app|--alias) name="$2"; shift ;; esac; shift; done
    f="${path.join(dir, 'activity')}/$name.json"
    [ -f "$f" ] && cat "$f" || exit 1 ;;
esac
`, { mode: 0o755 });
  // A git that fails on `diff`, and a PATH without clever, on demand.
  const realGit = which('git');
  const realNode = which('node');
  fs.mkdirSync(path.join(dir, 'nobin'));
  fs.symlinkSync(realGit, path.join(dir, 'nobin', 'git'));
  fs.symlinkSync(realNode, path.join(dir, 'nobin', 'node'));
  fs.mkdirSync(path.join(dir, 'badgit'));
  fs.writeFileSync(path.join(dir, 'badgit', 'git'), `#!/bin/sh
[ "$1" = diff ] && exit 128
exec "${realGit}" "$@"
`, { mode: 0o755 });
  const w = (file, body) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.writeFileSync(path.join(repo, file), body);
  };
  const composer = (paths) => JSON.stringify({ repositories: paths.map((url) => ({ type: 'path', url })) });
  sh(repo, 'git', ['init', '-q', '-b', 'main']);
  sh(repo, 'git', ['config', 'user.email', 't@t']);
  sh(repo, 'git', ['config', 'user.name', 't']);
  w('apps/back-office/composer.json', composer(['../../packages/core']));
  w('apps/webhook/composer.json', composer(['../../packages/core']));
  // application -> mid -> core: the core is a transitive dependency.
  w('apps/application/composer.json', composer(['../../packages/mid']));
  w('packages/mid/composer.json', composer(['../core']));
  w('packages/core/composer.json', '{}');
  for (const a of ['back-office', 'webhook', 'application']) w(`apps/${a}/src/a.php`, '<?php');
  w('packages/core/src/c.php', '<?php');
  const commit = (msg) => { sh(repo, 'git', ['add', '-A']); sh(repo, 'git', ['commit', '-qm', msg]); return sh(repo, 'git', ['rev-parse', 'HEAD']); };
  const deployed = (name, events) => fs.writeFileSync(path.join(dir, 'activity', `${name}.json`), JSON.stringify(events));
  const ok = (commit, date, action = 'DEPLOY') => ({ state: 'OK', action, commit: action === 'DEPLOY' ? commit : null, date });
  const exec = (env = {}) => {
    const out = path.join(dir, 'out');
    fs.writeFileSync(out, '');
    const r = spawnSync('node', [SCRIPT], {
      cwd: repo, encoding: 'utf8',
      env: { PATH: env.PATHMODE === 'noclever' ? path.join(dir, 'nobin') : env.PATHMODE === 'badgit' ? `${path.join(dir, 'badgit')}:${bin}:${process.env.PATH}` : `${bin}:${process.env.PATH}`, HOME: process.env.HOME, GITHUB_OUTPUT: out, TARGETS_APPS: JSON.stringify(TARGETS),
        TARGETS_PREFIX: 'p', TARGETS_CLEVER_ENV: 'staging', ...env, PATHMODE: undefined },
    });
    const outputs = {};
    for (const l of fs.readFileSync(out, 'utf8').split('\n').filter(Boolean)) {
      const i = l.indexOf('=');
      outputs[l.slice(0, i)] = l.slice(i + 1);
    }
    return { ...r, outputs, keys: (outputs.others ? JSON.parse(outputs.others).include : []).map((i) => i.key) };
  };
  return { dir, repo, w, commit, deployed, ok, exec, sh: (...a) => sh(repo, ...a) };
}

// Every Clever app runs `sha`.
function allAt(f, sha) {
  for (const n of ['back-office', 'webhook-api', 'webhook-worker', 'application']) f.deployed(`p-${n}-staging`, [f.ok(sha, '2026-01-01')]);
}

test('only the app whose folder changed is selected', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  f.w('apps/webhook/src/b.php', '<?php');
  f.commit('webhook');
  const r = f.exec();
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.outputs.bo, 'false');
  assert.strictEqual(r.outputs.application, 'false');
  assert.deepStrictEqual(r.keys, ['webhook']);
  assert.strictEqual(r.outputs.any, 'true');
  const item = JSON.parse(r.outputs.others).include[0];
  assert.strictEqual(item.apps, 'webhook-api webhook-worker');
  assert.strictEqual(item.datadog_service, 'wh');
});

test('a change in a path repository reaches every dependent, transitively', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  f.w('packages/core/src/c.php', '<?php // changed');
  f.commit('core');
  const r = f.exec();
  assert.strictEqual(r.outputs.bo, 'true');
  assert.strictEqual(r.outputs.application, 'true');
  assert.deepStrictEqual(r.keys, ['webhook']);
});

test('tests, docs, markdown and .github never trigger a deployment', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  f.w('apps/back-office/tests/Feature/x.php', '<?php');
  f.w('apps/back-office/docs/a.txt', 'x');
  f.w('apps/back-office/README.md', 'x');
  f.w('packages/core/tests/y.php', '<?php');
  f.w('.github/workflows/z.yml', 'x');
  f.commit('noise');
  const r = f.exec();
  assert.strictEqual(r.outputs.any, 'false');
  assert.strictEqual(r.outputs.bo, 'false');
  assert.deepStrictEqual(r.keys, []);
});

test('force deploys a target even when nothing changed; all forces every target', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  assert.strictEqual(f.exec({ TARGETS_FORCE: 'application' }).outputs.application, 'true');
  const all = f.exec({ TARGETS_FORCE: 'all' });
  assert.strictEqual(all.outputs.bo, 'true');
  assert.deepStrictEqual(all.keys, ['webhook']);
});

test('an unreadable activity, no deployed commit or an unknown commit deploys', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  fs.rmSync(path.join(f.dir, 'activity', 'p-back-office-staging.json'));
  f.deployed('p-webhook-worker-staging', [{ state: 'OK', action: 'UNDEPLOY', commit: null, date: '2026-01-02' }]);
  f.deployed('p-application-staging', [f.ok('0'.repeat(40), '2026-01-01')]);
  const r = f.exec();
  assert.strictEqual(r.outputs.bo, 'true');
  assert.strictEqual(r.outputs.application, 'true');
  assert.deepStrictEqual(r.keys, ['webhook']);
});

test('the nightly UNDEPLOY does not hide the deployed commit; the latest DEPLOY wins', () => {
  const f = fixture();
  const c1 = f.commit('init');
  f.w('apps/back-office/src/b.php', '<?php');
  const c2 = f.commit('second');
  allAt(f, c2);
  // Unsorted: an old deploy of c1, the latest deploy of c2, then a newer undeploy.
  f.deployed('p-back-office-staging', [f.ok(c2, '2026-02-01'), f.ok(c1, '2026-01-01'), f.ok(null, '2026-02-02', 'UNDEPLOY')]);
  const r = f.exec();
  assert.strictEqual(r.outputs.any, 'false');
});

test('a ref deploys only the forced targets, without history tests; without force it fails', () => {
  const f = fixture();
  f.commit('init');
  const forced = f.exec({ TARGETS_REF: 'v1', TARGETS_FORCE: 'back-office' });
  assert.strictEqual(forced.status, 0, forced.stderr);
  assert.strictEqual(forced.outputs.bo, 'true');
  assert.deepStrictEqual(forced.keys, []);
  assert.strictEqual(forced.outputs.application, 'false');
  assert.ok(!fs.existsSync(path.join(f.dir, 'clever.log')), 'no activity read with a ref');
  const none = f.exec({ TARGETS_REF: 'v1' });
  assert.notStrictEqual(none.status, 0);
  assert.match(none.stderr, /needs force/);
});

test('an unknown force key fails and lists the valid keys', () => {
  const f = fixture();
  f.commit('init');
  const r = f.exec({ TARGETS_FORCE: 'back-ofice' });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /unknown force key back-ofice; valid keys: back-office, webhook, application, all/);
});

test('a deployed commit that is not an ancestor of HEAD deploys (exit 1)', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  f.sh('git', ['checkout', '-q', '-b', 'other']);
  f.w('apps/back-office/src/o.php', '<?php');
  const other = f.commit('other branch');
  f.sh('git', ['checkout', '-q', 'main']);
  f.w('apps/webhook/src/m.php', '<?php');
  f.commit('main');
  f.deployed('p-back-office-staging', [f.ok(other, '2026-01-01')]);
  const r = f.exec();
  assert.strictEqual(r.outputs.bo, 'true');
  assert.match(fs.readFileSync(path.join(f.dir, 'out'), 'utf8'), /others=/);
});

test('a failing git diff deploys instead of skipping', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  const r = f.exec({ PATHMODE: 'badgit' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.outputs.bo, 'true');
  assert.strictEqual(r.outputs.application, 'true');
  assert.deepStrictEqual(r.keys, ['webhook']);
});

test('a missing clever binary (127) deploys everything', () => {
  const f = fixture();
  f.commit('init');
  const r = f.exec({ PATHMODE: 'noclever' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.outputs.bo, 'true');
  assert.strictEqual(r.outputs.application, 'true');
  assert.deepStrictEqual(r.keys, ['webhook']);
});

test('with an organisation the application is linked by name, then read by alias', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  const r = f.exec({ TARGETS_ORG: 'orga_x' });
  assert.strictEqual(r.outputs.any, 'false');
  const log = fs.readFileSync(path.join(f.dir, 'clever.log'), 'utf8');
  assert.match(log, /link p-back-office-staging --org orga_x --alias p-back-office-staging/);
  assert.match(log, /activity --alias p-back-office-staging --show-all --format json/);
});

test('webhook with a single app behind deploys both apps', () => {
  const f = fixture();
  const c1 = f.commit('init');
  f.w('apps/webhook/src/b.php', '<?php');
  const c2 = f.commit('webhook');
  allAt(f, c2);
  f.deployed('p-webhook-worker-staging', [f.ok(c1, '2026-01-01')]);
  const r = f.exec();
  assert.deepStrictEqual(r.keys, ['webhook']);
  assert.strictEqual(JSON.parse(r.outputs.others).include[0].apps, 'webhook-api webhook-worker');
  assert.strictEqual(r.outputs.bo, 'false');
});

test('a commit that is not 40 hexadecimal characters is unknown: deploy', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  f.deployed('p-back-office-staging', [f.ok('HEAD', '2026-01-01')]);
  assert.strictEqual(f.exec().outputs.bo, 'true');
});

test('custom first and last keys drive the bo and application outputs', () => {
  const f = fixture();
  const c1 = f.commit('init');
  allAt(f, c1);
  const r = f.exec({ TARGETS_FORCE: 'webhook,back-office', TARGETS_FIRST_KEY: 'webhook', TARGETS_LAST_KEY: 'back-office' });
  assert.strictEqual(r.outputs.bo, 'true');
  assert.strictEqual(r.outputs.application, 'true');
  assert.deepStrictEqual(r.keys, []);
});

test('Markdown under resources/ or public/ and public/docs stay inputs; docs/, tests and other Markdown do not', () => {
  const { isInput } = require('./clever-targets.js');
  const e = ['apps/a', 'packages/core'];
  assert.strictEqual(isInput('apps/a/resources/views/page.md', e), true);
  assert.strictEqual(isInput('apps/a/public/help.md', e), true);
  assert.strictEqual(isInput('apps/a/public/docs/index.html', e), true);
  assert.strictEqual(isInput('apps/a/docs/guide.html', e), false);
  assert.strictEqual(isInput('packages/core/docs/x.txt', e), false);
  assert.strictEqual(isInput('apps/a/README.md', e), false);
  assert.strictEqual(isInput('apps/a/src/tests/x.php', e), false);
  assert.strictEqual(isInput('apps/a/src/a.php', e), true);
});

test('a single-app repository (folder .) takes the whole repository as input', () => {
  const f = fixture();
  fs.rmSync(path.join(f.repo, 'apps'), { recursive: true });
  f.w('composer.json', '{}');
  f.w('app/a.php', '<?php');
  const c1 = f.commit('init');
  f.deployed('solo-main-prod', [f.ok(c1, '2026-01-01')]);
  const env = { TARGETS_APPS: JSON.stringify([{ key: 'main', folder: '.' }]), TARGETS_PREFIX: 'solo', TARGETS_CLEVER_ENV: 'prod' };
  assert.strictEqual(f.exec(env).outputs.any, 'false');
  f.w('app/b.php', '<?php');
  f.commit('change');
  assert.strictEqual(f.exec(env).outputs.any, 'true');
});

test('pr mode: touched apps against the merge base; a path repository selects every app', () => {
  const f = fixture();
  f.commit('init');
  f.sh('git', ['checkout', '-q', '-b', 'feature']);
  f.w('apps/webhook/src/b.php', '<?php');
  f.commit('webhook');
  let r = f.exec({ TARGETS_MODE: 'pr', TARGETS_BASE: 'main' });
  assert.deepStrictEqual(JSON.parse(r.outputs.matrix).include.map((i) => i.key), ['webhook']);
  assert.strictEqual(r.outputs.core_changed, 'false');
  f.w('packages/core/src/c.php', '<?php // changed');
  f.commit('core');
  r = f.exec({ TARGETS_MODE: 'pr', TARGETS_BASE: 'main' });
  assert.strictEqual(JSON.parse(r.outputs.matrix).include.length, 3);
  assert.strictEqual(r.outputs.core_changed, 'true');
});

test('pr mode: nothing relevant changed', () => {
  const f = fixture();
  f.commit('init');
  f.sh('git', ['checkout', '-q', '-b', 'feature']);
  f.w('apps/webhook/README.md', 'x');
  f.commit('docs');
  const r = f.exec({ TARGETS_MODE: 'pr', TARGETS_BASE: 'main' });
  assert.strictEqual(r.outputs.any, 'false');
  assert.strictEqual(r.outputs.matrix, '{"include":[]}');
});

test('invalid apps fail with a clear error', () => {
  const f = fixture();
  f.commit('init');
  const r = f.exec({ TARGETS_APPS: 'nope' });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /apps is not valid JSON/);
});
