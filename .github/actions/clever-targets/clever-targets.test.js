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
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'targets-'));
  const bin = path.join(dir, 'bin');
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(dir, 'activity'));
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(bin, 'clever'), `#!/bin/sh
case "$1" in
  link) exit 0 ;;
  activity)
    name=""
    while [ $# -gt 0 ]; do case "$1" in --app|--alias) name="$2"; shift ;; esac; shift; done
    f="${path.join(dir, 'activity')}/$name.json"
    [ -f "$f" ] && cat "$f" || exit 1 ;;
esac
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
      env: { PATH: `${bin}:${process.env.PATH}`, HOME: process.env.HOME, GITHUB_OUTPUT: out, TARGETS_APPS: JSON.stringify(TARGETS),
        TARGETS_PREFIX: 'p', TARGETS_CLEVER_ENV: 'staging', ...env },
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

test('a ref only deploys the forced targets, without history tests', () => {
  const f = fixture();
  f.commit('init');
  const none = f.exec({ TARGETS_REF: 'v1' });
  assert.strictEqual(none.outputs.any, 'false');
  const forced = f.exec({ TARGETS_REF: 'v1', TARGETS_FORCE: 'back-office' });
  assert.strictEqual(forced.outputs.bo, 'true');
  assert.deepStrictEqual(forced.keys, []);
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
