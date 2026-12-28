// GET /api/state: the dashboard's data, as a serverless function.
// Env: GITHUB_TOKEN (read-only, Issues: read) and GITHUB_REPO (owner/name).
import rawConfig from '../../board.config.json' with { type: 'json' };
import { isRepo, parseConfig } from '../lib/config.js';
import { boardPayload } from '../lib/payload.js';

export async function GET(request) {
  const demo = new URL(request.url).searchParams.get('demo') === '1';
  try {
    const config = parseConfig(rawConfig);
    const repo = process.env.GITHUB_REPO || config.project.repo;
    const token = process.env.GITHUB_TOKEN;
    if (!demo && (!isRepo(repo) || !token)) {
      return Response.json({ error: 'Set GITHUB_REPO (owner/name) and GITHUB_TOKEN for this deployment.' }, { status: 500 });
    }
    return Response.json(await boardPayload({ config, mode: demo ? 'demo' : 'live', repo, token }), {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30' },
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 502 });
  }
}
