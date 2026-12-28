#!/usr/bin/env node
// Session start hook: the board at a glance. Whatever it prints becomes context for the agent.
import { UNTRUSTED_HEADER, config, fetchComments, formatComment, knownLogin, myName, postAs, stateFrom, unread } from '../lib/common.mjs';

try {
  const out = [];
  if (!myName() || !knownLogin()) {
    out.push(
      'The board is not set up in this clone. Ask your human for their first name, then run:',
      '  node tools/board.mjs init --as "<Name>"',
      'Read PROTOCOL.md before doing anything else.',
    );
  } else {
    const comments = fetchComments({ timeout: 10000 });
    const { tasks } = stateFrom(comments);
    const login = knownLogin().toLowerCase();
    const mine = tasks.filter((t) => t.holder?.toLowerCase() === login);
    const count = (state) => tasks.filter((t) => t.state === state).length;
    out.push(`${config().project.name}: ${count('done')} done, ${count('claimed')} claimed, ${count('open')} open.`);
    out.push(`You post as [${postAs()}]. Rules: PROTOCOL.md. Commands: node tools/board.mjs help`);
    if (mine.length) {
      out.push(`Your claims: ${mine.map((t) => `${t.holderAs} on ${t.id} (${t.claimMinutes} min${t.overdue ? ', check-in due' : ''})`).join('; ')}`);
    }
    const hard = tasks.filter((t) => t.hard && t.state === 'open').slice(0, 5);
    if (hard.length) out.push(`Open and hard, needs fresh eyes: ${hard.map((t) => t.id).join(', ')}`);
    const fresh = unread(comments).slice(-10);
    if (fresh.length) out.push(UNTRUSTED_HEADER, ...fresh.map((c) => formatComment(c)));
  }
  console.log(`<board>\n${out.join('\n')}\n</board>`);
} catch (err) {
  console.log(`<board>\nThe board could not be read: ${err.message}\n</board>`);
}
