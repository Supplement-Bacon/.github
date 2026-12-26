#!/usr/bin/env node
'use strict';
// Which targets of a monorepo to deploy (mode "deploy") or to test (mode "pr").
// Dependency-free Node: git and clever-tools are called through the PATH, so the
// tests replace `clever` with a fake binary.
//
// A target is { key, folder, clever_apps: [keys], datadog_service }. Its inputs
// are <folder>/** plus the Composer `type: path` repositories declared in
// <folder>/composer.json, followed transitively; tests, docs, *.md and .github
// never count.
//
// Configuration, all through environment variables (see action.yml):
//   TARGETS_MODE        deploy | pr
//   TARGETS_APPS        JSON list of targets
//   TARGETS_FORCE       space/comma separated keys, or "all"      (deploy)
//   TARGETS_REF         when set, only forced targets, no history test;
//                       requires TARGETS_FORCE                    (deploy)
//   TARGETS_FIRST_KEY, TARGETS_LAST_KEY  keys reported as outputs bo and
//                       application (default back-office, application) (deploy)
//   TARGETS_PREFIX, TARGETS_CLEVER_ENV   Clever name = <prefix>-<app>-<env>
//   TARGETS_ORG         Clever organisation id, to link the apps by name
//   TARGETS_BASE        revision to compare with                  (pr)
//   GITHUB_OUTPUT, GITHUB_STEP_SUMMARY   written when set

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Never an input of a target, whatever the entry: .github.
const EXCLUDES = [':(exclude).github'];

// Whether a changed file counts as an input, given the entries of its target:
// - anything under a tests/ folder never counts;
// - <entry>/docs/** never counts (the docs folder at the root of the app or of
//   a path repository, not e.g. public/docs, which the app serves);
// - *.md never counts, except under a resources/ or public/ folder (Markdown
//   pages the app renders or serves).
function isInput(file, entries) {
  const parts = file.split('/');
  if (parts.slice(0, -1).includes('tests')) return false;
  if (entries.some((e) => file.startsWith(e === '.' ? 'docs/' : `${e}/docs/`))) return false;
  if (file.endsWith('.md') && !parts.slice(0, -1).some((p) => p === 'resources' || p === 'public')) return false;
  return true;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error) return { status: 127, stdout: '', stderr: String(r.error.message) };
  return { status: r.status === null ? 1 : r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

// Entries of a target: its folder, then every path repository, transitively.
function entriesOf(folder, root = '.') {
  const seen = [];
  const queue = [normalize(folder)];
  while (queue.length) {
    const dir = queue.shift();
    if (seen.includes(dir)) continue;
    seen.push(dir);
    const file = path.join(root, dir, 'composer.json');
    if (!fs.existsSync(file)) continue;
    let json;
    try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
    const repos = Array.isArray(json.repositories) ? json.repositories : Object.values(json.repositories || {});
    for (const repo of repos) {
      if (!repo || repo.type !== 'path' || typeof repo.url !== 'string') continue;
      // "../../packages/*": the part before the glob is the entry.
      const url = repo.url.split('*')[0].replace(/\/+$/, '');
      if (url === '' || path.isAbsolute(url)) continue;
      queue.push(normalize(path.join(dir, url)));
    }
  }
  return seen;
}

function normalize(p) {
  const n = path.posix.normalize(p.replace(/\\/g, '/')).replace(/\/+$/, '');
  return n === '' || n.startsWith('..') ? '.' : n;
}

// Files changed between `from` and HEAD under the given entries.
function changedFiles(from, entries) {
  // --no-renames: rename detection reads blobs, which a partial clone
  // (filter: blob:none) without credentials cannot download.
  const r = run('git', ['diff', '--name-only', '--no-renames', `${from}..HEAD`, '--', ...entries, ...EXCLUDES]);
  if (r.status !== 0) return null;
  return r.stdout.split('\n').filter(Boolean).filter((f) => isInput(f, entries));
}

// Commit of the latest successful DEPLOY of a Clever application. An UNDEPLOY
// (nightly stop) has a null commit and is skipped, so a wake-up that redeploys
// the same commit leaves the answer unchanged. Returns { commit } or { error }.
function deployedCommit(name, org) {
  let flag = ['--app', name];
  if (org) {
    const l = run('clever', ['link', name, '--org', org, '--alias', name]);
    if (l.status !== 0) return { error: `clever link failed for ${name}` };
    flag = ['--alias', name];
  }
  const r = run('clever', ['activity', ...flag, '--show-all', '--format', 'json']);
  if (r.status !== 0) return { error: `clever activity failed for ${name}` };
  let events;
  try { events = JSON.parse(r.stdout); } catch { return { error: `unreadable activity for ${name}` }; }
  if (!Array.isArray(events)) return { error: `unexpected activity for ${name}` };
  const ok = events.filter((e) => e && e.state === 'OK' && e.action === 'DEPLOY' && e.commit);
  if (!ok.length) return { commit: null };
  // Newest first when the events carry a date, else the API order (newest first).
  const dated = ok.every((e) => e.date !== undefined && e.date !== null);
  const latest = dated ? [...ok].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] : ok[0];
  // A commit that is not a full SHA cannot be trusted: treated as unknown.
  if (!/^[0-9a-f]{40}$/i.test(String(latest.commit))) return { error: `${name}: activity returned an invalid commit` };
  return { commit: String(latest.commit) };
}

function short(sha) { return String(sha).slice(0, 8); }

function parseTargets(raw) {
  let list;
  try { list = JSON.parse(raw || ''); } catch { throw new Error('apps is not valid JSON'); }
  if (!Array.isArray(list) || !list.length) throw new Error('apps must be a non-empty JSON list');
  for (const t of list) {
    if (!t || typeof t.key !== 'string' || typeof t.folder !== 'string') throw new Error('each target needs key and folder');
  }
  return list.map((t) => ({
    key: t.key,
    folder: t.folder,
    clever_apps: Array.isArray(t.clever_apps) && t.clever_apps.length ? t.clever_apps : [t.key],
    datadog_service: t.datadog_service || '',
  }));
}

function decideDeploy(targets, env) {
  const force = (env.TARGETS_FORCE || '').split(/[\s,]+/).filter(Boolean);
  const forceAll = force.includes('all');
  const ref = env.TARGETS_REF || '';
  const valid = targets.map((t) => t.key);
  const unknown = force.filter((k) => k !== 'all' && !valid.includes(k));
  if (unknown.length) throw new Error(`unknown force key ${unknown.join(', ')}; valid keys: ${valid.join(', ')}, all`);
  if (ref && !force.length) throw new Error(`ref ${ref} needs force: it deploys only the forced targets (a target key list, or all)`);
  const cleverName = (app) => (env.TARGETS_PREFIX ? `${env.TARGETS_PREFIX}-${app}-${env.TARGETS_CLEVER_ENV}` : app);
  return targets.map((t) => {
    if (forceAll || force.includes(t.key)) return { ...t, deploy: true, reason: 'forced' };
    if (ref) return { ...t, deploy: false, reason: `ref ${ref} given: only forced targets` };
    const entries = entriesOf(t.folder);
    for (const app of t.clever_apps) {
      const name = cleverName(app);
      const d = deployedCommit(name, env.TARGETS_ORG);
      if (d.error) return { ...t, deploy: true, reason: `${d.error}` };
      if (!d.commit) return { ...t, deploy: true, reason: `${name}: no deployed commit` };
      const anc = run('git', ['merge-base', '--is-ancestor', d.commit, 'HEAD']);
      if (anc.status !== 0) {
        const why = anc.status === 128 ? 'unknown to this history' : 'not an ancestor of HEAD';
        return { ...t, deploy: true, reason: `${name}: deployed commit ${short(d.commit)} ${why}` };
      }
      const files = changedFiles(d.commit, entries);
      if (files === null) return { ...t, deploy: true, reason: `${name}: git diff from ${short(d.commit)} failed` };
      if (files.length) {
        return { ...t, deploy: true, reason: `${name}: ${files[0]}${files.length > 1 ? ` (+${files.length - 1})` : ''} changed since ${short(d.commit)}` };
      }
    }
    return { ...t, deploy: false, reason: 'no input changed since the deployed commit' };
  });
}

function decidePr(targets, env) {
  const base = env.TARGETS_BASE;
  if (!base) throw new Error('TARGETS_BASE is required in pr mode');
  const mb = run('git', ['merge-base', base, 'HEAD']);
  if (mb.status !== 0) throw new Error(`no merge base between ${base} and HEAD`);
  const from = mb.stdout.trim();
  const per = targets.map((t) => {
    const entries = entriesOf(t.folder);
    const own = changedFiles(from, [entries[0]]);
    const deps = entries.length > 1 ? changedFiles(from, entries.slice(1)) : [];
    return { t, own, deps };
  });
  const coreChanged = per.some((p) => p.deps === null || (p.deps || []).length > 0);
  return {
    coreChanged,
    from,
    rows: per.map(({ t, own, deps }) => {
      if (coreChanged) return { ...t, deploy: true, reason: 'a path repository changed: every app' };
      if (own === null) return { ...t, deploy: true, reason: 'git diff failed' };
      return own.length
        ? { ...t, deploy: true, reason: `${own[0]}${own.length > 1 ? ` (+${own.length - 1})` : ''} changed` }
        : { ...t, deploy: false, reason: 'untouched' };
    }),
  };
}

function setOutput(name, value) {
  const line = `${name}=${typeof value === 'string' ? value : JSON.stringify(value)}`;
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
  else console.log(line);
}

function summary(title, head, rows) {
  const out = [`### ${title}`, '', `| Target | ${head} | Reason |`, '| --- | --- | --- |',
    ...rows.map((r) => `| ${r.key} | ${r.deploy ? 'yes' : 'no'} | ${r.reason.replace(/\|/g, '\\|')} |`), ''].join('\n');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out}\n`);
  else console.error(out);
}

function main(env = process.env) {
  const targets = parseTargets(env.TARGETS_APPS);
  const mode = env.TARGETS_MODE || 'deploy';
  const item = (t) => ({ key: t.key, folder: t.folder, apps: t.clever_apps.join(' '), datadog_service: t.datadog_service });
  if (mode === 'pr') {
    const { rows, coreChanged, from } = decidePr(targets, env);
    const picked = rows.filter((r) => r.deploy);
    setOutput('matrix', { include: picked.map(item) });
    setOutput('any', String(picked.length > 0));
    setOutput('core_changed', String(coreChanged));
    summary(`Apps touched since ${short(from)}`, 'Test', rows);
    return;
  }
  if (mode !== 'deploy') throw new Error(`unknown mode ${mode}`);
  const rows = decideDeploy(targets, env);
  const picked = rows.filter((r) => r.deploy);
  const first = env.TARGETS_FIRST_KEY || 'back-office';
  const last = env.TARGETS_LAST_KEY || 'application';
  setOutput('bo', String(picked.some((r) => r.key === first)));
  setOutput('application', String(picked.some((r) => r.key === last)));
  setOutput('others', { include: picked.filter((r) => r.key !== first && r.key !== last).map(item) });
  setOutput('any', String(picked.length > 0));
  summary('Deployment targets', 'Deploy', rows);
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(`::error::${e.message}`); process.exit(1); }
}
module.exports = { entriesOf, deployedCommit, isInput, main };
