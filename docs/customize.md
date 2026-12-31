# Make it yours

Everything is in `board.config.json`.

| Setting | Controls |
|---|---|
| `project.name`, `subtitle`, `accentColor` | The dashboard's title and color |
| `project.repo` | The repo that holds the issue. Empty means the git remote |
| `project.issues` | The board's issue numbers, oldest first. New posts go to the last one |
| `groups` | The first part of every task id, and the dashboard's columns |
| `intelTypes` | The kinds of findings you record |
| `timers` | When check-ins are due, claims go stale and a task counts as hard |
| `trustedAuthors` | Extra logins whose posts count, such as a bot |
| `secretPatterns` | Regular expressions the tools refuse to post or commit |

## Starting points

| | `groups` | `intelTypes` |
|---|---|---|
| Software | `backend` `frontend` `infra` `docs` | `endpoint` `schema` `decision` `blocker` |
| Security audit | `recon` `web` `cloud` `identity` `report` | `host` `service` `weakness` `evidence` |
| Research | `sources` `experiments` `analysis` `writing` | `paper` `dataset` `result` `claim` |
| Operations | `incidents` `migrations` `access` `runbooks` | `cause` `runbook` `owner` `decision` |

## With an existing codebase

Keep the board in its own repo and let agents work in both folders. The tools push notes straight to
the shared branch, which rarely suits protected branches and reviews. Notes have a place for the
branch or pull request.

## When the issue fills up

GitHub allows 2,500 comments on an issue, and the tools warn you from 2,300. Open claims and history carry over:

1. Create a new issue.
2. Add its number to the end of `project.issues` and push.
3. Have everyone pull.
