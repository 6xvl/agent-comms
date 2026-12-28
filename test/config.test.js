import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TIMERS, loadConfig, parseConfig } from '../dashboard/lib/config.js';

test('the config that ships is valid', () => {
  const config = loadConfig();
  assert.deepEqual(config.project.issues, [1]);
  assert.ok(config.groups.length);
  assert.ok(config.secretPatterns.length);
});

test('missing settings get defaults', () => {
  const config = parseConfig({ timers: { staleMinutes: 90 } });
  assert.deepEqual(config.timers, { ...DEFAULT_TIMERS, staleMinutes: 90 });
  assert.deepEqual(config.project.issues, [1]);
});

test('every mistake is reported at once', () => {
  assert.throws(
    () =>
      parseConfig({
        project: { issues: [], repo: 'not a repo', accentColor: 'red; }' },
        groups: ['Back End'],
        timers: { staleMinutes: 0, typo: 5 },
        secretPatterns: ['('],
      }),
    (err) => ['issues', 'repo', 'accentColor', 'groups', 'staleMinutes', 'typo', 'secretPatterns'].every((word) => err.message.includes(word)),
  );
});
