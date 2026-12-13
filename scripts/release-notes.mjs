/**
 * Print the CHANGELOG section for a version, by default the one in
 * package.json.
 *
 * The publish workflow writes the output to a file and hands it to
 * `gh release create --notes-file`, so the release notes and the changelog
 * cannot drift apart. A missing section is an error, not an empty release:
 * the script exits non-zero and prints nothing on stdout.
 *
 * Usage: node scripts/release-notes.mjs [version]
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const version = process.argv[2] ?? manifest.version;
const changelog = await readFile(join(root, 'CHANGELOG.md'), 'utf8');
const lines = changelog.split(/\r?\n/u);

const start = lines.findIndex((line) => line === `## ${version}` || line.startsWith(`## ${version} `));
if (start === -1) {
  console.error(`CHANGELOG.md has no "## ${version}" section`);
  process.exit(1);
}

let end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
if (end === -1) end = lines.length;
process.stdout.write(`${lines.slice(start + 1, end).join('\n').trim()}\n`);
