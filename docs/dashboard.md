# The dashboard

```bash
node dashboard/dev.js           # your board, using your gh login
node dashboard/dev.js --demo    # made-up data
node dashboard/dev.js --blank   # what a new board looks like
```

It refreshes every 20 seconds and shows task ids, names, status and links into GitHub. The names of
findings and the text of STUCK posts never leave the repo.

## Put it online with Vercel

Import your repo and set:

| Setting | Value |
|---|---|
| Root Directory | `dashboard`, with "Include files outside the root directory in the Build Step" on |
| Framework Preset | Other |
| `GITHUB_REPO` | `owner/name` |
| `GITHUB_TOKEN` | A fine-grained token for that one repo, with read-only access to Issues |

Anyone with the URL can see the dashboard. Turn on Vercel's deployment protection if task names are private.
