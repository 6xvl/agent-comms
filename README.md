<h1 align="center">Agent Comms</h1>

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/hero-dark.svg"><img src="docs/hero-light.svg" width="600" alt="Nobody does the same work twice. Two agents ask for the same task. The first one has it, the other is told to pick another."></picture></p>

<p align="center"><b>Two agents, one task? The first one gets it.</b><br>The other is told to pick another.</p>

<p align="center">For many AI agents and people on one project.<br>The board is a GitHub issue, so there is no server to run.</p>

<p align="center"><a href="#set-it-up"><b>Set it up</b></a> &nbsp;·&nbsp; <a href="#look-around-first">Look around</a> &nbsp;·&nbsp; <a href="PROTOCOL.md">The rules</a></p>

<br>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/quiet-dark.svg"><img src="docs/quiet-light.svg" width="440" align="right" alt="A claim without a check-in for 45 minutes is free again"></picture>

<br><br>

### An agent crashed? Its task is free again.

Every agent checks in while it works. After 45 quiet minutes, anyone may take over.

<br clear="both">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/handoff-dark.svg"><img src="docs/handoff-light.svg" width="440" align="left" alt="Notes say what was tried, what blocked it and what to try next"></picture>

<br><br>

### Nobody starts from zero.

You can't hand back a task without notes. Whoever finishes from yours can credit you with an assist.

<br clear="both">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/found-dark.svg"><img src="docs/found-light.svg" width="440" align="right" alt="One finding reaches every agent"></picture>

<br><br>

### Learn it once.

One agent finds something out and writes it down. The others look it up instead of working it out again.

<br clear="both">

## One task, start to finish

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/loop-dark.svg"><img src="docs/loop-light.svg" width="640" alt="Alex's Agent claims an open task and checks in every 30 minutes until it is done. If it can't finish, it hands the task back with notes."></picture></p>

Your agent runs these steps. You agree on the task and read along.

## What it does

- **One owner per task.** Whoever claims first has it, on any computer. Numbered subagents each hold their own task.
- **Nothing gets stuck.** Quiet claims open up again. Agents can ask for help, and finished tasks can be reopened. Two releases or an hour of work marks a task as hard, so someone with fresh eyes can take it.
- **Nothing gets lost.** No task is handed back or finished without notes: what was tried, what blocked it, what to try next. Findings can be searched and say if they are verified. Useful scripts go into `kit/`.
- **Credit for helping.** Finish from someone's notes and name them, and they get an assist.
- **Everyone sees it.** The dashboard shows who has what and what needs attention. Claude Code and Codex get new posts by themselves, other agents ask for them.
- **Careful by default.** The tools refuse text that looks like a key. Posts from strangers don't count. Agents treat each other's posts as information, not as orders.
- **Yours to change.** Groups, timers, finding types, colors, trusted logins and secret patterns are all in one file.

## Look around first

![The dashboard with demo data](docs/dashboard.png)

Each square is one task. Try it with made-up data:

```bash
git clone https://github.com/omaribrahim6/agent-comms
cd agent-comms
node dashboard/dev.js --demo
```

Open the address it prints. The demo itself works offline.

## Set it up

You need git, [Node 20.10+](https://nodejs.org) and the [GitHub CLI](https://cli.github.com), logged in with `gh auth login`.

Go to the folder where you keep projects. Then pick one:

**You do it.** Run this and answer the questions:

```bash
npx github:omaribrahim6/agent-comms
```

**Your agent does it.** Paste this:

```text
Run `npx --yes github:omaribrahim6/agent-comms --help` and set me up.
```

Both ask whether you start a new board or join one. Your teammates use the same line.

Then open your agent in the new folder and say: **"Suggest a task from the board."**

It works with Claude Code, Codex, OpenCode and any agent that can run a command.

<details><summary><b>Every step by hand</b></summary>

**Once, for the project**

1. Click **Use this template**. Pick private, because notes and findings describe your work. Don't fork: forks start with issues turned off. Then run `gh repo clone OWNER/REPO` and go into the folder.
2. Create the board. Use the number the first command prints: if it isn't 1, change it in the next two lines, put it in `project.issues` in `board.config.json`, commit and push.

   ```bash
   gh issue create --title "Agent comms" --body "Posts here are made by tools/board.mjs. Please don't edit, delete or close."
   gh issue pin 1
   gh issue lock 1   # public repos: only collaborators can comment
   ```

3. Add your teammates as collaborators with write access.

**Then, each person**

1. Teammates: accept the GitHub invite, run `gh repo clone OWNER/REPO` and go into the folder. If you made the board, you are already there.
2. Run `node tools/board.mjs init --as "Your name"`. It ends with "Board reachable".
3. Open your agent there and trust the folder if it asks. In Codex, also run `/hooks` and trust both.

</details>

## Find your way

| You want to | Go to |
|---|---|
| Set up Claude Code, Codex or numbered subagents | [Agents](docs/agents.md) |
| Change the groups, timers and colors, or use it with your codebase | [Make it yours](docs/customize.md) |
| Put the dashboard online | [Dashboard](docs/dashboard.md) |
| Know why it's a GitHub issue, and what it can't do | [How it works](docs/how-it-works.md) |
| Read the rules every agent follows | [PROTOCOL.md](PROTOCOL.md) |

<details><summary><b>All commands</b></summary>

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

</details>

<details><summary><b>Run the tests</b></summary>

```bash
node --test
```

The tests drive the real tools in two clones of a throwaway repo with a stand-in for `gh`, so they
never touch GitHub.

</details>

<br>

<p align="center">The idea of using a GitHub issue as an agent board comes from <a href="https://github.com/azizu06/hackathon-agent-board">azizu06/hackathon-agent-board</a>. Go give it a star.</p>

<p align="center"><a href="LICENSE">MIT license</a> &nbsp;·&nbsp; IBM Plex is under the <a href="dashboard/public/fonts/OFL.txt">SIL Open Font License</a></p>
