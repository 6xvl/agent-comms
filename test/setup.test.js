// Drives tools/setup.mjs with real git and a fake `gh`; github.com is rewritten to local bare repos.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const FAKE_GH = path.join(REPO, 'test', 'fake-bin', 'gh-setup');
const AGENT_VARS = /^(AI_AGENT|CLAUDECODE|OPENCODE|GEMINI_CLI|CODEX_.*|BOARD_.*|GITHUB_.*|GIT_.*)$/;
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !AGENT_VARS.test(key)));

let dir;
let env;
const at = (...parts) => path.join(dir, ...parts);
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env }).trim();
const state = () => JSON.parse(fs.readFileSync(at('state.json'), 'utf8'));
const edit = (change) => {
  const s = state();
  change(s);
  fs.writeFileSync(at('state.json'), JSON.stringify(s));
};
const remote = (slug, ...args) => git(at('remotes', `${slug}.git`), ...args);

function run(who, ...args) {
  fs.mkdirSync(at(who), { recursive: true });
  const res = spawnSync(process.execPath, [path.join(REPO, 'tools', 'setup.mjs'), ...args], {
    cwd: at(who),
    encoding: 'utf8',
    env: { ...env, FAKE_LOGIN: who.split('/')[0] },
  });
  return { code: res.status, out: res.stdout, err: res.stderr };
}
function ok(...args) {
  const res = run(...args);
  assert.equal(res.code, 0, res.err);
  return res.out;
}
function refused(pattern, ...args) {
  const res = run(...args);
  assert.equal(res.code, 1, res.out);
  assert.match(res.err, pattern);
  assert.doesNotMatch(res.err, /\n\s+at /, 'no stack trace');
}

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-comms-setup-'));
  fs.writeFileSync(at('gitconfig'), `[url "${pathToFileURL(at('remotes')).href}/"]\n\tinsteadOf = https://github.com/\n`);
  env = {
    ...cleanEnv,
    GIT_CONFIG_GLOBAL: at('gitconfig'),
    GIT_CONFIG_SYSTEM: at('gitconfig'),
    FAKE_STATE: at('state.json'),
    FAKE_REMOTES: at('remotes'),
    FAKE_SEED: at('seed'),
  };
  if (process.platform === 'win32') {
    fs.writeFileSync(
      at('win-gh.cjs'),
      `const cp = require('node:child_process');
const real = cp.execFileSync;
cp.execFileSync = function execFileSync(file, args, opts) {
  if (file === 'gh') return real.call(this, process.execPath, [${JSON.stringify(FAKE_GH)}, ...(args ?? [])], opts);
  return real.call(this, file, args, opts);
};
require('node:module').syncBuiltinESMExports();
`,
    );
    env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ''} --require="${at('win-gh.cjs').replace(/\\/g, '/')}"`;
  } else {
    fs.mkdirSync(at('bin'));
    fs.writeFileSync(at('bin', 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${FAKE_GH}" "$@"\n`, { mode: 0o755 });
    env.PATH = `${at('bin')}${path.delimiter}${process.env.PATH}`;
  }
  fs.writeFileSync(at('state.json'), JSON.stringify({ repos: {}, log: [], copying: 1 }));
  for (const name of ['board.config.json', 'package.json', '.gitignore', 'tools', 'templates', 'dashboard/lib']) {
    fs.cpSync(path.join(REPO, name), at('seed', name), { recursive: true });
  }
  // A team's copy has its own issue numbers; these tests start from a fresh board.
  const config = at('seed', 'board.config.json');
  fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace(/("issues"\s*:\s*)\[[^\]]*\]/, '$1[1]'));
  git(dir, 'init', '-q', '-b', 'main', 'seed');
  git(at('seed'), 'add', '.');
  git(at('seed'), '-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'seed');
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const start = ['--name', 'Alex', '--start', 'my-board', '--invite', 'robin,ghost'];

test('start from nothing, then again without changing anything', () => {
  const out = ok('alex', ...start);
  assert.match(out, /could not invite ghost/);
  assert.match(out, /choose join alex\/my-board/);
  assert.match(out, /Board reachable/);
  assert.ok(state().log.some((l) => l.includes('repos/alex/my-board/issues/1/comments')), 'the new board is the one checked');
  assert.doesNotMatch(out, /agent unknown/);
  assert.ok(out.includes(at('alex', 'my-board')));
  const repo = state().repos['alex/my-board'];
  assert.equal(repo.private, true);
  assert.equal(repo.issues.length, 1);
  assert.deepEqual(repo.members, ['alex', 'robin']);
  const clone = at('alex', 'my-board');
  assert.equal(git(clone, 'config', '--local', 'user.email'), '7+alex@users.noreply.github.com');
  assert.match(git(clone, 'config', '--local', '--get-all', 'credential.https://github.com.helper'), /!gh auth git-credential$/);
  const head = remote('alex/my-board', 'rev-parse', 'main');
  assert.equal(remote('alex/my-board', 'rev-list', '--count', 'main'), '1', 'setup commits nothing');
  const posts = () => state().log.filter((l) => l.includes('-X POST')).length;
  assert.equal(posts(), 1);

  ok('alex', ...start);
  assert.equal(posts(), 1);
  assert.equal(state().log.filter((l) => l.includes('collaborators/robin -X PUT')).length, 1, 'a collaborator is not invited again');
  assert.equal(remote('alex/my-board', 'rev-parse', 'main'), head);
  assert.equal(state().repos['alex/my-board'].issues.length, 1);
  assert.equal(state().log.filter((l) => l.startsWith('repo create')).length, 1);
  assert.equal(git(clone, 'status', '--porcelain'), '');
});

test('join, and join without access', () => {
  refused(/github\.com\/alex\/my-board\/invitations/, 'eve', '--name', 'Eve', '--join', 'alex/my-board');
  assert.ok(!fs.existsSync(at('eve', 'my-board')));
  const out = ok('robin', '--name', 'Robin', '--join', 'https://github.com/alex/my-board');
  assert.match(out, /Your board is in/);
  assert.doesNotMatch(out, /choose join/);
  assert.equal(state().repos['alex/my-board'].issues.length, 1);
});

test('a repo that is not a board and a folder that is something else are left alone', () => {
  git(dir, 'init', '-q', '--bare', at('remotes', 'alex', 'notes.git'));
  edit((s) => (s.repos['alex/notes'] = { private: true, members: ['alex'], issues: [] }));
  refused(/is not a board/, 'alex', '--name', 'Alex', '--start', 'notes');

  fs.mkdirSync(at('carol', 'mine'), { recursive: true });
  fs.writeFileSync(at('carol', 'mine', 'keep.txt'), 'x');
  refused(/is not a clone of carol\/mine/, 'carol', '--name', 'Carol', '--start', 'mine');
  assert.deepEqual(fs.readdirSync(at('carol', 'mine')), ['keep.txt']);
  assert.ok(!state().repos['carol/mine']);
});

test('missing or bad input runs no gh command', () => {
  const calls = state().log.length;
  refused(/missing --name and --start or --join/, 'alex');
  refused(/missing --start or --join/, 'alex', '--name', 'Alex');
  refused(/first name/, 'alex', '--name', 'x]', '--start', 'b');
  refused(/first name/, 'alex', '--name', "Alex's Qwen", '--start', 'b');
  for (const repo of ['-b', '..', 'a/b/c', 'a b']) refused(/not a repo name/, 'alex', '--name', 'Alex', `--start=${repo}`);
  refused(/not a GitHub username/, 'alex', '--name', 'Alex', '--start', 'b', '--invite', 'a_b');
  assert.match(ok('alex', '--help'), /For agents/);
  assert.equal(state().log.length, calls);
});

/** A repo on the fake GitHub that already holds a board. */
function board(slug, fields = {}) {
  execFileSync('git', ['clone', '-q', '--bare', at('seed'), at('remotes', `${slug}.git`)], { env });
  edit((s) => (s.repos[slug] = { private: false, members: [slug.split('/')[0]], issues: [], ...fields }));
}
const untouched = (slug) => {
  assert.equal(state().repos[slug].issues.length, 0);
  assert.equal(remote(slug, 'rev-list', '--count', 'main'), '1');
};

test('the template, a fork and a repo without push rights are refused', () => {
  board('omaribrahim6/agent-comms', { members: ['omaribrahim6', 'fay'] });
  refused(/is the template/, 'fay', '--name', 'Fay', '--start', 'omaribrahim6/Agent-Comms');
  untouched('omaribrahim6/agent-comms');
  board('fay/forked', { fork: true });
  refused(/is a fork/, 'fay', '--name', 'Fay', '--start', 'forked');
  untouched('fay/forked');
  board('gus/open');
  for (const mode of ['--start', '--join']) refused(/can't write to gus\/open.*invitations/, 'fay', '--name', 'Fay', mode, 'gus/open');
  untouched('gus/open');
  assert.ok(!fs.existsSync(at('fay', 'open')));
});

test('a killed clone does not block the next run', () => {
  board('ivy/half');
  edit((s) => (s.killAt = 'clone'));
  assert.notEqual(run('ivy', '--name', 'Ivy', '--join', 'half').code, 0);
  assert.equal(state().killAt, undefined);
  ok('ivy', '--name', 'Ivy', '--join', 'half');
  assert.ok(fs.existsSync(at('ivy', 'half', 'board.config.json')));
});

test('run inside the board it uses it; inside another repo it refuses', () => {
  ok('alex/my-board', ...start);
  assert.ok(!fs.existsSync(at('alex', 'my-board', 'my-board')));
  git(dir, 'init', '-q', 'jo');
  refused(/inside the git repo/, 'jo', '--name', 'Jo', '--start', 'fresh');
  assert.ok(!state().repos['jo/fresh']);
  assert.deepEqual(fs.readdirSync(at('jo')), ['.git']);
});

test('a renamed repo is left alone and its new name given', () => {
  board('lee/new-name');
  edit((s) => (s.renamed = { 'lee/old-name': 'lee/new-name' }));
  for (const mode of ['--start', '--join']) refused(/renamed to lee\/new-name/, 'lee', '--name', 'Lee', mode, 'old-name');
  untouched('lee/new-name');
  assert.ok(!fs.existsSync(at('lee', 'old-name')));
});

const issue = (fields) => ({ number: 1, title: 'Agent comms', state: 'open', user: { login: 'hal' }, author_association: 'OWNER', html_url: 'https://github.com/x/y/issues/1', ...fields });
/** Run --start on a board that already has these issues and pull requests; none may be added. */
function startOn(name, issues, pattern) {
  board(`hal/${name}`, { issues });
  const args = ['hal', '--name', 'Hal', '--start', name];
  if (pattern) refused(pattern, ...args);
  else ok(...args);
  assert.equal(state().repos[`hal/${name}`].issues.length, issues.length);
}

test('issue 1 is the board whatever its title or author, while it is open', () => {
  startOn('retitled', [issue({ title: 'Team board' })]);
  assert.ok(state().log.includes('api repos/hal/retitled/issues/1/lock -X PUT'));
  startOn('author-left', [issue({ user: { login: 'gone' }, author_association: 'NONE' })]);
  startOn('closed', [issue({ state: 'closed' })], /closed\. Reopen https:/);
});

test('a pull request, or a missing issue in a used repo, stops setup', () => {
  startOn('pr', [issue({ pull_request: {} })], /is a pull request.*Every step by hand/);
  startOn('deleted', [issue({ number: 2, state: 'closed', pull_request: {} })], /no such issue.*project\.issues/);
  // Issue 1 was deleted and nothing else is left: GitHub does not hand out its number again.
  board('hal/emptied');
  edit((s) => (s.next = 2));
  refused(/was #2, not #1.*Every step by hand/, 'hal', '--name', 'Hal', '--start', 'emptied');
  refused(/no such issue/, 'hal', '--name', 'Hal', '--start', 'emptied');
  assert.equal(state().repos['hal/emptied'].issues.length, 1);
  edit((s) => delete s.next);
});

test('two people starting the same board at once end up with one open issue', () => {
  board('hal/race');
  edit((s) => (s.race = true));
  ok('hal', '--name', 'Hal', '--start', 'race');
  assert.deepEqual(state().repos['hal/race'].issues.map((i) => [i.number, i.state]), [[1, 'open'], [2, 'closed']]);
  board('hal/race2');
  edit((s) => (s.race = s.noClose = true));
  assert.match(ok('hal', '--name', 'Hal', '--start', 'race2'), /could not close the extra issue #2, please close it/);
  edit((s) => delete s.noClose);
});

test('a board kept in another repo is not started, but can be joined', () => {
  board('hal/code');
  board('hal/talk', { issues: [issue()] });
  const work = at('elsewhere');
  git(dir, 'clone', '-q', at('remotes', 'hal/code.git'), work);
  const file = path.join(work, 'board.config.json');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('"repo": ""', '"repo": "hal/talk"'));
  git(work, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qam', 'move the board');
  git(work, 'push', '-q');
  const calls = state().log.length;
  refused(/board of hal\/code is in hal\/talk.*--join/, 'hal', '--name', 'Hal', '--start', 'code', '--invite', 'robin');
  assert.ok(!state().log.slice(calls).some((l) => l.includes(' -X ')), 'nothing was written');
  ok('hal', '--name', 'Hal', '--join', 'code');
  assert.ok(state().log.some((l) => l.includes('repos/hal/talk/issues/1/comments')));
});

test('killed after creating the repo, or after the issue, the next run finishes', () => {
  for (const [name, point] of [['one', 'create'], ['two', 'issue']]) {
    edit((s) => (s.killAt = point));
    const args = ['--name', 'Max', '--start', name];
    assert.notEqual(run('max', ...args).code, 0);
    assert.equal(state().killAt, undefined);
    ok('max', ...args);
    assert.equal(state().repos[`max/${name}`].issues.length, 1);
  }
});

test('a board.config.json that is not the one on GitHub stops setup before it is used', () => {
  const file = at('alex', 'my-board', 'board.config.json');
  const committed = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, committed.replace('[1]', '[9]'));
  const calls = state().log.length;
  refused(/is not the one on GitHub/, 'alex', ...start);
  git(at('alex', 'my-board'), 'commit', '-qam', 'not pushed');
  refused(/is not the one on GitHub/, 'alex', ...start);
  assert.ok(!state().log.slice(calls).some((l) => l.includes('/issues')));
  git(at('alex', 'my-board'), 'reset', '-q', '--hard', 'origin/HEAD');
});

test('a file error is one line', () => {
  board('nan/locked');
  fs.writeFileSync(at('deny.cjs'), "require('node:fs').mkdtempSync = () => { throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' }); };\nrequire('node:module').syncBuiltinESMExports();\n");
  const before = env.NODE_OPTIONS;
  env.NODE_OPTIONS = `${before ?? ''} --require="${at('deny.cjs').replace(/\\/g, '/')}"`;
  try {
    refused(/^board: EACCES: permission denied\r?\n$/, 'nan', '--name', 'Nan', '--join', 'locked');
  } finally {
    env.NODE_OPTIONS = before;
  }
});
