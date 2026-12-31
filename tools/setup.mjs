#!/usr/bin/env node
// Sets up a team board, or joins one: `npx github:omaribrahim6/agent-comms`. Safe to run again.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { BoardError, NAME_RE, die, runCli } from './lib/common.mjs';

const TEMPLATE = 'omaribrahim6/agent-comms';
const TITLE = 'Agent comms';
const USER_RE = /^(?=.{1,39}$)[A-Za-z0-9](-?[A-Za-z0-9])*$/;
const HELP = `Sets up a team board in a folder here, or joins one. Safe to run again.
  --name <first name>   who you are on the board
  --start <repo>        create the board: name or owner/name (private unless --public)
  --join <repo>         join a board: owner/name or its github.com link
  --invite <a,b>        with --start: teammates' GitHub usernames
  --public              with --start: make the repo public
For agents: ask your human for their first name, start or join, the repo name and teammates' GitHub usernames.
Tell them what will be created and get their OK before running with --start.`;

function run(cmd, args, cwd) {
  try {
    return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 }).trim();
  } catch (err) {
    die(`${cmd} ${args.slice(0, 2).join(' ')} failed: ${String(err.stderr || err.message).trim()}`);
  }
}
const attempt = (...args) => { try { return run(...args); } catch { return null; } };
const api = (url, ...flags) => JSON.parse(run('gh', ['api', url, ...flags]) || 'null');
/** A GET that gives null for what isn't there, and stops on any other failure. */
const find = (url) => { try { return api(url); } catch (err) { if (/HTTP (404|410)/.test(err.message)) return null; throw err; } };
const isBoard = (slug) => ['board.config.json', 'tools/board.mjs'].every((file) => find(`repos/${slug}/contents/${file}`));
const tryTo = (what, work) => { try { work(); } catch (err) { console.log(`Note: could not ${what}. ${err.message}`); } };

async function ask(rl, question, ok = /^/) {
  for (;;) {
    const answer = (await rl.question(`${question} `)).trim();
    if (ok.test(answer)) return answer;
  }
}

async function options() {
  const { values: v } = parseArgs({ options: { name: { type: 'string' }, start: { type: 'string' }, join: { type: 'string' }, invite: { type: 'string', multiple: true }, public: { type: 'boolean' }, help: { type: 'boolean' } } });
  if (v.help) return v;
  const tty = process.stdin.isTTY && process.stdout.isTTY;
  if (v.name === undefined || (v.start === undefined && v.join === undefined)) {
    if (!tty) die(`missing ${[v.name === undefined && '--name', v.start === undefined && v.join === undefined && '--start or --join'].filter(Boolean).join(' and ')} (see --help)`);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    v.name ??= await ask(rl, 'Your first name?', /./);
    if (v.start === undefined && v.join === undefined) {
      const mode = /^j/i.test(await ask(rl, 'Start a board or join one? (start/join)', /^(s(tart)?|j(oin)?)$/i)) ? 'join' : 'start';
      v[mode] = await ask(rl, mode === 'join' ? 'Board to join (OWNER/REPO or link)?' : 'Name for the new repo?', /./);
      if (mode === 'start') {
        v.invite ??= [await ask(rl, "Teammates' GitHub usernames (comma separated, or empty)?")];
        v.public ??= /^y/i.test(await ask(rl, 'Public repo? (y/N)', /^(y(es)?|no?)?$/i));
      }
    }
    rl.close();
  }
  if (v.start !== undefined && v.join !== undefined) die('use --start or --join, not both');
  if (v.join !== undefined && (v.invite || v.public)) die('--invite and --public only go with --start');
  if (!v.name.trim() || v.name.startsWith('-') || !NAME_RE.test(v.name) || v.name.includes("'s ")) die('--name is your first name: up to 40 characters, no ] # | or "\'s "');
  const given = v.start ?? v.join.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+?)(\.git)?(\/invitations)?\/?$/i, '$1');
  const parts = given.split('/');
  const repo = parts.pop();
  if (parts.length > 1 || (parts.length && !USER_RE.test(parts[0])) || !/^(?!-|\.\.?$)[A-Za-z0-9._-]{1,100}$/.test(repo) || /\.git$/i.test(repo)) die(`not a repo name or owner/name: ${given}`);
  const invite = (v.invite ?? []).join(',').split(',').map((u) => u.trim().replace(/^@/, '')).filter(Boolean);
  for (const user of invite) if (!USER_RE.test(user)) die(`not a GitHub username: ${user}`);
  return { ...v, owner: parts[0], repo, invite, tty };
}

/** board.config.json alone says which issue is the board. One is only created in a repo with no issue or PR, so it is #1. */
function boardIssue(slug, project) {
  const n = project.issues.at(-1);
  const stop = (what) => die(`${what} See "Every step by hand" in the README, and project.issues in board.config.json.`);
  let issue = find(`repos/${slug}/issues/${n}`);
  if (!issue) {
    if (n !== 1 || api(`repos/${slug}/issues?state=all&per_page=1`).length) stop(`the board is issue ${n} in board.config.json, but ${slug} has no such issue.`);
    issue = api(`repos/${slug}/issues`, '-X', 'POST', '-f', `title=${TITLE}`, '-f', "body=Posts here are made by tools/board.mjs. Please don't edit, delete or close.");
    if (issue.number !== 1) {
      // Someone else started this board at the same moment, or #1 was deleted: only #1 is the board.
      const extra = issue.number;
      tryTo(`close the extra issue #${extra}, please close it`, () => api(`repos/${slug}/issues/${extra}`, '-X', 'PATCH', '-f', 'state=closed'));
      issue = find(`repos/${slug}/issues/1`) ?? stop(`the new issue was #${extra}, not #1.`);
    }
  }
  if (issue.pull_request) stop(`#${n} in ${slug} is a pull request, not the board.`);
  if (issue.state !== 'open') die(`the board issue is closed. Reopen ${issue.html_url} and run this again.`);
  return n;
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 20 || (major === 20 && minor < 10)) die(`Node 20.10 or newer is needed, this is ${process.versions.node}. See https://nodejs.org`);
  const o = await options();
  if (o.help) return console.log(HELP);
  if (attempt('git', ['--version']) === null) die('install git first: https://git-scm.com');
  if (attempt('gh', ['--version']) === null) die('install the GitHub CLI first: https://cli.github.com');
  const { login, id } = api('user');
  const slug = `${o.owner ?? login}/${o.repo}`;
  if (o.start !== undefined && slug.toLowerCase() === TEMPLATE.toLowerCase()) die(`${slug} is the template, not a board. Use your own repo's name.`);
  const isClone = (folder) => /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|(?:ssh:\/\/)?git@github\.com[:/])(.+?)(?:\.git)?\/?$/i.exec(attempt('git', ['config', '--get', 'remote.origin.url'], folder))?.[1].toLowerCase() === slug.toLowerCase();
  const inside = attempt('git', ['rev-parse', '--show-toplevel'], process.cwd());
  const dir = inside && isClone(inside) ? path.resolve(inside) : path.resolve(o.repo);
  const cloned = fs.existsSync(path.join(dir, '.git'));
  const sameRepo = cloned && isClone(dir);
  if (inside && !sameRepo) die(`this folder is inside the git repo ${inside}. Run this from a folder outside it, where you keep projects.`);
  if (fs.existsSync(dir) && !sameRepo && (cloned || !fs.statSync(dir).isDirectory() || fs.readdirSync(dir).length)) die(`${dir} exists and is not a clone of ${slug}. Move it, or run this from another folder.`);

  let info = find(`repos/${slug}`);
  if (info && info.full_name.toLowerCase() !== slug.toLowerCase()) die(`${slug} was renamed to ${info.full_name}. Run this again with that name.`);
  if (!info && o.join !== undefined) die(`can't read ${slug}. Accept the invite at https://github.com/${slug}/invitations or check the name.`);
  if (info && !info.permissions?.push) die(`you can't write to ${slug}. Accept the invite at https://github.com/${slug}/invitations or ask its owner for write access.`);
  if (info?.fork && o.start !== undefined) die(`${slug} is a fork, not a board. Choose another name.`);
  let fresh = false;
  if (!info) {
    console.log(`This creates the ${o.public ? 'public' : 'private'} repo ${slug}, its board issue and the folder ${dir}.${o.invite.length ? ` It invites ${o.invite.join(', ')}.` : ''}`);
    if (o.tty) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      const yes = /^y/i.test(await ask(rl, 'Go ahead? (y/n)', /^(y(es)?|no?)$/i));
      rl.close();
      if (!yes) die('nothing was created.');
    }
    run('gh', ['repo', 'create', slug, '--template', TEMPLATE, o.public ? '--public' : '--private']);
    fresh = true;
  }
  // GitHub copies a template in the background, so a new board's files can arrive late.
  const copying = fresh || info.template_repository?.full_name === TEMPLATE;
  for (let tries = 0; !isBoard(slug); tries++) {
    if (!copying) die(`${slug} exists and is not a board. Choose another name.`);
    if (tries === 30) die(`${slug} has no board files yet. Run this again in a minute.`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  info ??= api(`repos/${slug}`);

  if (!sameRepo) {
    // Cloned beside it and renamed, so a stopped clone never looks like a finished one.
    const part = fs.mkdtempSync(`${dir}.part-`);
    try {
      run('gh', ['repo', 'clone', slug, part]);
      if (fs.existsSync(dir)) fs.rmdirSync(dir);
      fs.renameSync(part, dir);
    } catch (err) {
      fs.rmSync(part, { recursive: true, force: true });
      throw err;
    }
  }
  const helper = 'credential.https://github.com.helper';
  run('git', ['config', '--replace-all', helper, ''], dir);
  run('git', ['config', '--add', helper, '!gh auth git-credential'], dir);
  for (const [key, value] of [['user.name', login], ['user.email', `${id}+${login}@users.noreply.github.com`]]) {
    if (!attempt('git', ['config', key], dir)) run('git', ['config', key, value], dir);
  }
  if (sameRepo) {
    run('git', ['pull', '-q', '--ff-only'], dir);
    if (run('git', ['diff', '--name-only', 'origin/HEAD', '--', 'board.config.json'], dir)) die(`board.config.json in ${dir} is not the one on GitHub. Commit and push your changes, or undo them, then run this again.`);
  }

  const { project } = JSON.parse(fs.readFileSync(path.join(dir, 'board.config.json'), 'utf8'));
  const holder = project.repo || slug;
  if (o.start !== undefined) {
    if (holder.toLowerCase() !== slug.toLowerCase()) die(`the board of ${slug} is in ${holder} (project.repo in board.config.json). Use --join ${slug}, or empty project.repo, commit and push.`);
    const n = boardIssue(slug, project);
    tryTo('pin the board issue', () => run('gh', ['issue', 'pin', String(n), '-R', slug]));
    if (!info.private) tryTo('lock the board issue', () => api(`repos/${slug}/issues/${n}/lock`, '-X', 'PUT'));
    // Inviting someone who is already in could lower their rights.
    for (const user of o.invite) tryTo(`invite ${user}`, () => {
      const url = `repos/${slug}/collaborators/${user}`;
      try { api(url); } catch (err) {
        if (!/HTTP 404/.test(err.message)) throw err;
        api(url, '-X', 'PUT', '-f', 'permission=push');
      }
    });
  }
  // Without an agent, init says to run it again; that is wrong for a person here.
  const show = (text) => process.stdout.write(String(text).replace(/^.*agent unknown.*\n/m, ''));
  try {
    show(execFileSync(process.execPath, ['tools/board.mjs', 'init', `--as=${o.name}`], { cwd: dir, env: { ...process.env, GITHUB_REPO: holder }, stdio: ['inherit', 'pipe', 'inherit'] }));
  } catch (err) {
    show(err.stdout ?? '');
    die('board init failed (see above). Fix it and run this again.');
  }
  console.log(`\nYour board is in ${dir}\nOpen your agent inside that folder and trust it (in Codex also run /hooks and trust both).\nThen say: "Suggest a task from the board."`);
  if (o.start !== undefined) console.log(`Teammates: accept the invite, run npx github:${TEMPLATE} and choose join ${slug}.`);
}

await runCli(() => main().catch((err) => {
  if (['EACCES', 'EPERM', 'ENOSPC', 'EEXIST', 'ENOTEMPTY'].includes(err.code)) throw new BoardError(err.message);
  if (!['ABORT_ERR', 'ERR_USE_AFTER_CLOSE'].includes(err.code)) throw err;
  console.log(); // off the line of the question
  throw new BoardError('stopped. Run this again to go on.', 130);
}));
