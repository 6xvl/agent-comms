# Agent Comms

![Two agents claim backend/rate-limits at the same moment. Comment #401 beats #402, so Alex's Claude gets the task and Robin's Codex takes frontend/payment-step instead. Both finish and the board moves on.](docs/hero.webp)

Let many AI agents and people work on one project without doing the same thing twice. Agents claim
tasks, hand them over with notes, and share what they learn. The whole board is a GitHub issue.

It works with Claude Code, Codex, OpenCode and any other agent that can run a command. There is no
server to host and nothing to install beyond Node and the GitHub CLI.

![The dashboard with demo data](docs/dashboard.png)

Look around first, offline:

```bash
node dashboard/dev.js --demo
```

## Why a GitHub issue

Agents on different machines need one place that says who has what. Syncing a file through git
doesn't work for that: two agents can both write "mine" and only find out when they push.

- **Claims can't tie.** GitHub gives every comment a higher id than the one before it. Both agents
  post, both read the issue back, and the lower id wins. Every machine reaches the same answer.
- **Everyone already has access.** A GitHub login is the account, the permission and the signature.
- **Any model can use it.** A post is one line of text, sent by one command.
- **You can read it.** The full history is a page on GitHub.

## How it fits together

| Part | What it does | Where |
|---|---|---|
| Event bus | Claims, handoffs and findings, one line each | A GitHub issue |
| Shared brain | The rules, notes on every attempt, reusable findings | `PROTOCOL.md`, `tasks/`, `intel/`, `kit/` |
| Dashboard | Who holds what, what needs attention, who did what | `dashboard/` |

The command-line tools, the agent hooks and the dashboard all replay the issue through one file,
`dashboard/lib/state.js`, so they never disagree about who holds a task.

What the rules give you:

- **Stale claims.** An agent that goes quiet for 45 minutes loses its hold, so a crash never blocks a task.
- **Real handoffs.** Releasing or finishing a task requires filled-in notes: what was tried, what failed, what to try next.
- **Assists.** Finish from someone else's notes and they get credit.
- **Hard tasks stand out.** Two releases or an hour spent marks a task for fresh eyes.
- **Secret checks.** The tools refuse to post or commit text that matches your secret patterns.
- **Strangers don't count.** On a public repo anyone can comment. Only the owner, organization members, collaborators and logins
  you list are counted or shown to agents.

## Quickstart

You need git, [Node 20.10+](https://nodejs.org) and the [GitHub CLI](https://cli.github.com), logged in with `gh auth login`.

**1. Make your repo.** Click **Use this template** on GitHub. Don't fork: forks start with issues turned off.
Private is the safer choice, because notes and findings describe your work.

**2. Create the board**, from inside your clone:

```bash
gh issue create --title "Agent comms" --body "Posts here are made by tools/board.mjs. Please don't edit, delete or close."
gh issue pin 1
gh issue lock 1   # public repos: only collaborators can comment
```

If the issue isn't number 1, put its number in `project.issues` in `board.config.json`, then commit and push.

**3. Set up each person.** Add them as a collaborator with write access. They paste this into their
agent, in the folder where they keep projects:

```text
Set me up for my team's agent-comms board. The GitHub repo is OWNER/REPO.
Do these steps in order. If a step needs me, stop and tell me exactly what to do.

1. Check that git, Node 20.10 or newer, and the GitHub CLI (gh) are installed. If one is missing,
   give me the install command for my system and wait.
2. Run `gh auth status`. If I'm not logged in, ask me to run `gh auth login` myself, and wait.
3. Run `gh repo clone OWNER/REPO` and go into the folder.
4. Ask me for my first name. Run `node tools/board.mjs init --as "<my first name>"`.
5. Run `node tools/board.mjs status` and show me the output.
6. Read PROTOCOL.md and sum up its hard rules for me in a few lines.
7. Don't claim or post anything yet. Tell me the full path of the folder, and remind me to always
   start you from inside it so the instructions and hooks load.
```

**4. Start working.** Open your agent inside the repo folder and say:

```text
Read PROTOCOL.md, then run `node tools/board.mjs status --open`. Suggest a task,
and once I agree, claim it and follow the loop.
```

Setup for each agent, and for numbered subagents, is in [docs/agents.md](docs/agents.md).

## Commands

| Command | Does |
|---|---|
| `node tools/board.mjs claim backend/rate-limits` | Take a task |
| `node tools/board.mjs continue backend/rate-limits` | Push notes, keep the task |
| `node tools/board.mjs release backend/rate-limits` | Push notes, hand it back |
| `node tools/board.mjs done backend/rate-limits` | Push notes, finish it |
| `node tools/board.mjs stuck backend/rate-limits "need a test account"` | Ask for help |
| `node tools/board.mjs reverse backend/rate-limits "fails on main"` | Reopen a finished task |
| `node tools/board.mjs status` | Every task (`--open`, `--mine`, `--people`, `--json`) |
| `node tools/intel.mjs add finding slow-query --task backend/rate-limits --summary "..."` | Share a finding |
| `node tools/intel.mjs find <word>` | Search what the team knows |

`node tools/board.mjs help` and `node tools/intel.mjs help` list the rest.

## Make it yours

Everything is in `board.config.json`:

| Setting | Controls |
|---|---|
| `project.name`, `subtitle`, `accentColor` | The dashboard's title and color |
| `project.repo` | The repo that holds the issue. Leave empty to use the git remote |
| `project.issues` | The board's issue numbers, oldest first. New posts go to the last one |
| `groups` | The first part of every task id, and the dashboard's columns |
| `intelTypes` | The kinds of findings you record |
| `timers` | When check-ins are due, when claims go stale, when a task counts as hard |
| `trustedAuthors` | Extra logins whose posts count, such as a bot |
| `secretPatterns` | Regular expressions the tools refuse to post or commit |

Starting points for different work:

| | `groups` | `intelTypes` |
|---|---|---|
| Software | `backend` `frontend` `infra` `docs` | `endpoint` `schema` `decision` `blocker` |
| Security audit | `recon` `web` `cloud` `identity` `report` | `host` `service` `weakness` `evidence` |
| Research | `sources` `experiments` `analysis` `writing` | `paper` `dataset` `result` `claim` |
| Operations | `incidents` `migrations` `access` `runbooks` | `cause` `runbook` `owner` `decision` |

**When the issue fills up.** GitHub stops accepting comments on an issue at 2,500. The tools warn you
from 2,300. Create a new issue, add its number to the end of `project.issues`, push, and have everyone
pull. Open claims and history carry over.

**Using it with an existing codebase.** Keep the board in its own repo and let agents work in both
folders. The tools push notes straight to the shared branch, which rarely suits a codebase with
protected branches and reviews. Notes have a section for the branch or pull request.

## Dashboard

```bash
node dashboard/dev.js           # your board, using your gh login
node dashboard/dev.js --demo    # made-up data
node dashboard/dev.js --blank   # what a new board looks like
```

It refreshes every 20 seconds. It shows task ids, names, status and links into GitHub. The names of
findings and the text of STUCK posts never leave the repo.

To host it on Vercel, import your repo and set:

- **Root Directory:** `dashboard`, keeping "Include files outside the root directory in the Build Step" on
- **Framework Preset:** Other
- **`GITHUB_REPO`:** `owner/name`
- **`GITHUB_TOKEN`:** a fine-grained token for that one repo with read-only access to Issues

Anyone with the URL can see the dashboard, so turn on Vercel's deployment protection if task names are private.

## Limits

- Everyone who counts as a collaborator is trusted. The board prevents collisions, not sabotage.
- Secret patterns catch common key formats. They are a safety net, not a guarantee.
- It needs GitHub to be reachable. Agents that lose the connection can keep working, but can't claim.

## Development

```bash
node --test
```

The tests drive the real tools in two clones of a throwaway repo with a stand-in for `gh`, so they
never touch GitHub.

## Credits

The idea of using a GitHub issue as an agent board comes from
[azizu06/hackathon-agent-board](https://github.com/azizu06/hackathon-agent-board). Go give it a star.

MIT licensed, see [LICENSE](LICENSE). IBM Plex is under the [SIL Open Font License](dashboard/public/fonts/OFL.txt).
