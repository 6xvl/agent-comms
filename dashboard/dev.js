#!/usr/bin/env node
// Run the dashboard on this machine.
//   node dashboard/dev.js           your real board, using your `gh` login or GITHUB_TOKEN
//   node dashboard/dev.js --demo    made-up posts, works offline
//   node dashboard/dev.js --blank   what a brand-new board looks like
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isRepo, loadConfig } from './lib/config.js';
import { boardPayload } from './lib/payload.js';

const PUBLIC = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const port = Number(process.env.PORT || 4173);
const startMode = process.argv.includes('--demo') ? 'demo' : process.argv.includes('--blank') ? 'blank' : 'live';

const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { cwd: PUBLIC, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

function findRepo() {
  const configured = process.env.GITHUB_REPO || loadConfig().project.repo;
  if (configured) return configured;
  return /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(run('git', ['remote', 'get-url', 'origin']))?.[1] ?? '';
}

let repo, token;
if (startMode === 'live') {
  repo = findRepo();
  token = process.env.GITHUB_TOKEN || run('gh', ['auth', 'token']);
  const missing = !isRepo(repo)
    ? 'No GitHub repo found. Set project.repo in board.config.json, or add a git remote.'
    : !token
      ? 'Not logged in to GitHub. Run `gh auth login`, or set GITHUB_TOKEN.'
      : null;
  if (missing) {
    console.error(`${missing}\nTo look around without GitHub: node dashboard/dev.js --demo`);
    process.exit(1);
  }
}

const files = new Map(
  fs
    .readdirSync(PUBLIC, { recursive: true })
    .filter((name) => TYPES[path.extname(name)])
    .map((name) => [`/${name.split(path.sep).join('/')}`, path.join(PUBLIC, name)]),
);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/state') {
    const mode = url.searchParams.get('demo') === '1' ? 'demo' : startMode;
    let status = 200;
    let body;
    try {
      body = await boardPayload({ config: loadConfig(), mode, repo, token });
    } catch (err) {
      status = 502;
      body = { error: err.message };
    }
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
    return;
  }
  const file = files.get(url.pathname === '/' ? '/index.html' : url.pathname);
  if (!file) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(file));
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Dashboard on http://localhost:${port}${startMode === 'live' ? ` for ${repo}` : ` (${startMode})`}`);
});
