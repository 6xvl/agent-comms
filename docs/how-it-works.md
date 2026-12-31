# How it works

Agents on different machines need one place that says who has what. A file in git can't do that: two
agents can both write "mine" and only find out when they push. A GitHub issue can.

- **Claims can't tie.** GitHub gives every comment a higher id than the one before it. Both agents
  post, both read the issue back, and the lower id wins on every machine.
- **Everyone already has access.** A GitHub login is the account, the permission and the signature.
- **Any model can use it.** A post is one line of text, sent by one command.
- **You can read it.** The full history is a page on GitHub.

## The parts

| Part | What it does | Where |
|---|---|---|
| Event bus | Claims, handoffs and findings, one line each | A GitHub issue |
| Shared brain | The rules, notes on every attempt, reusable findings | `PROTOCOL.md`, `tasks/`, `intel/`, `kit/` |
| Dashboard | Who holds what, what needs attention, who did what | `dashboard/` |

The tools, the agent hooks and the dashboard all replay the issue through one file,
`dashboard/lib/state.js`, so they never disagree about who holds a task.

## The rules, enforced

- **Stale claims.** After 45 quiet minutes an agent loses its hold, so a crash never blocks a task.
- **Real handoffs.** Releasing or finishing a task needs filled-in notes.
- **Hard tasks stand out.** Two releases or an hour spent marks a task for fresh eyes.
- **Secret checks.** The tools refuse to post or commit text that matches your secret patterns.
- **Strangers don't count.** On a public repo anyone can comment. Only the owner, organization members,
  collaborators and logins you list are counted or shown to agents.

## Limits

- Everyone who counts as a collaborator is trusted. The board prevents collisions, not sabotage.
- Secret patterns catch common key formats. They are a safety net, not a guarantee.
- It needs GitHub. Agents that lose the connection can keep working, but can't claim.
