// Turns GitHub API comments into the shape the board works with, and decides whose posts count.

// Anyone on GitHub can comment on a public repo's issue. Only people with a role in the repo
// can hold tasks or reach an agent's context; add other logins (bots) to trustedAuthors.
const TRUSTED_ROLES = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

export function normalizeComment(row, issue) {
  return {
    id: row.id,
    issue,
    login: row.user?.login ?? 'ghost',
    role: row.author_association ?? 'NONE',
    created_at: row.created_at,
    updated_at: row.updated_at,
    url: row.html_url ?? null,
    body: row.body ?? '',
  };
}

export function trustedComments(comments, trustedAuthors = []) {
  const extra = new Set(trustedAuthors.map((login) => login.toLowerCase()));
  return comments.filter((c) => TRUSTED_ROLES.has(c.role) || extra.has(c.login.toLowerCase()));
}

/** Where to resume an incremental fetch: a minute before the newest update, so late arrivals aren't missed. */
export function resumePoint(comments) {
  let newest = null;
  for (const c of comments) if (!newest || c.updated_at > newest) newest = c.updated_at;
  return newest ? new Date(Date.parse(newest) - 60_000).toISOString() : null;
}
