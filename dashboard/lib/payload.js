// Builds the dashboard's JSON. Shared by the serverless function and the local server.
import { buildState, publicState } from './state.js';
import { trustedComments } from './comments.js';
import { loadComments } from './github.js';
import { demoComments, demoGroups } from '../fixtures/demo.js';

/** mode: "live" reads GitHub, "demo" uses made-up posts, "blank" is a board nobody has used yet. */
export async function boardPayload({ config, mode = 'live', repo, token }) {
  let comments = [];
  if (mode === 'demo') comments = demoComments();
  if (mode === 'live') {
    comments = trustedComments(await loadComments({ repo, issues: config.project.issues, token }), config.trustedAuthors);
  }
  const { name, subtitle, accentColor, issues } = config.project;
  return {
    mode,
    project: {
      name,
      subtitle,
      accentColor,
      issueUrl: mode === 'live' ? `https://github.com/${repo}/issues/${issues.at(-1)}` : null,
    },
    groups: mode === 'demo' ? demoGroups : config.groups,
    timers: config.timers,
    ...publicState(buildState(comments, { timers: config.timers })),
  };
}
