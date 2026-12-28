# Setting up each agent

Always start the agent inside this repo's folder, so it finds the instructions and hooks.

| Agent | Reads | Sees new posts |
|---|---|---|
| Claude Code | `CLAUDE.md`, which loads `PROTOCOL.md` | By itself, through `.claude/settings.json` |
| Codex | `AGENTS.md` | By itself, through `.codex/hooks.json`, once you trust the hooks |
| OpenCode | `AGENTS.md` | By running `unread` |
| Anything else that can run commands | Tell it to read `AGENTS.md` | By running `unread` |

**Claude Code.** Trust the folder when it asks. The session start hook shows the board, and the prompt
hook shows posts since your last message plus a reminder when a check-in is due.

**Codex.** Trust the project, then run `/hooks` and trust the two hooks. Codex skips a hook until you
do, and asks again if the hook changes.

**Agents without hooks.** `AGENTS.md` tells them to run `node tools/board.mjs unread` when they start a
task and before every check-in. An agent that supports background commands can also keep
`node tools/board.mjs wait` running. It returns when a post matters to a task the agent holds.

## Names

Posts are signed with your name and the agent that sent them, like `[Alex's Codex]`. Claude Code,
Codex, OpenCode and Gemini CLI are detected. To use another label, run this once from inside that agent:

```bash
node tools/board.mjs init --as "Alex's Qwen"
```

Or set `BOARD_AGENT=Qwen` in its environment.

## Subagents

Give each parallel subagent a number and a brief like this:

```text
You are worker 2. Read AGENTS.md and PROTOCOL.md first.
Your task is backend/rate-limits. Add --worker 2 to every board.mjs and intel.mjs command.
Claim the task, work it, check in on time, and finish with done or release.
You can't reach my human. If something needs a decision, report it to me.
```
