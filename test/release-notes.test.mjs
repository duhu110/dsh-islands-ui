import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';

const run = promisify(execFile);
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const notes = (version) =>
  run(process.execPath, ['scripts/release-notes.mjs', ...(version === undefined ? [] : [version])], { cwd: root });

test('the release notes are the changelog section of the package version', async () => {
  const { version } = JSON.parse(await read('package.json'));
  const changelog = await read('CHANGELOG.md');
  const { stdout } = await notes();

  assert.ok(stdout.startsWith('### '), 'the notes start below the version heading');
  assert.doesNotMatch(stdout, /^## /mu, 'the notes hold exactly one version section');
  assert.ok(changelog.includes(stdout.trim()), 'the notes are a verbatim changelog section');
  assert.match(changelog, new RegExp(`^## ${version.replace(/\./gu, '\\.')} `, 'mu'), 'the section is the package version');
});

test('a version without a changelog section fails instead of releasing empty notes', async () => {
  await assert.rejects(
    notes('0.0.0-nope'),
    (error) => error.code === 1 && /no "## 0\.0\.0-nope" section/u.test(error.stderr),
  );
});
