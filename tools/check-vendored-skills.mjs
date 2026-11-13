// Fails if a third-party skill in `.claude/skills/` differs from its pinned upstream commit.
//
// Those files are instructions for the AI, written outside the project, and each one was read in
// full before it was copied (`.claude/skills/THIRD-PARTY.md`). A change made here, by hand or by a
// tool, would be an instruction that nobody reviewed. So each local file is hashed as Git does
// (`git hash-object --no-filters`), and compared with the blob at the same path in the upstream
// commit, which GitHub's API lists. Files that upstream does not have also fail.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const SKILLS = '.claude/skills';
const THIRD_PARTY = join(ROOT, SKILLS, 'THIRD-PARTY.md');
/** Where each skill lives in its upstream repository, and the license that travels with it. */
const UPSTREAM_SKILLS = 'skills';
const UPSTREAM_LICENSE = 'LICENSE';

/**
 * Reads each source of THIRD-PARTY.md: a `##` section whose table names its origin, its commit and
 * the copy of its license, followed by an `### Incluidas` table whose first column names a skill.
 */
export function parseThirdParty(markdown) {
  const sources = markdown
    .split(/^## /m)
    .slice(1)
    .filter((section) => /^\|\s*Origen\s*\|/m.test(section))
    .map((section) => {
      const repository = /^\|\s*Origen\s*\|\s*\[`([\w.-]+\/[\w.-]+)`\]/m.exec(section)?.[1];
      const commit = /^\|\s*Commit\s*\|\s*`([0-9a-f]{40})`/m.exec(section)?.[1];
      const license = /^\|\s*Licencia\s*\|[^\n]*?\[`([^`]+)`\]/m.exec(section)?.[1];
      const included = /^### Incluidas\n([\s\S]*?)(?=^#|(?![\s\S]))/m.exec(section)?.[1] ?? '';
      const skills = [...included.matchAll(/^\|\s*`([\w-]+)`\s*\|/gm)].map(([, name]) => name);

      const name = repository ?? section.split('\n')[0];
      if (repository === undefined) throw new Error(`${name}: no origin repository`);
      if (commit === undefined) throw new Error(`${name}: no full commit pinned`);
      if (license === undefined) throw new Error(`${name}: no copy of the license named`);
      if (skills.length === 0) throw new Error(`${name}: no included skill`);
      return { repository, commit, license, skills };
    });

  if (sources.length === 0) throw new Error('THIRD-PARTY.md names no third-party source');
  return sources;
}

/** The identifier that Git gives to these bytes, as `git hash-object --no-filters` does. */
export function gitBlobId(bytes) {
  return createHash('sha1')
    .update(Buffer.concat([Buffer.from(`blob ${String(bytes.length)}\0`), bytes]))
    .digest('hex');
}

/** Maps the local path of each file that must match upstream to its upstream blob. */
export function expectedFiles(source, upstreamTree) {
  const blobs = new Map(
    upstreamTree.filter(({ type }) => type === 'blob').map(({ path, sha }) => [path, sha]),
  );
  const where = `${source.repository} at ${source.commit}`;
  const expected = new Map();

  const license = blobs.get(UPSTREAM_LICENSE);
  if (license === undefined) throw new Error(`${where} has no ${UPSTREAM_LICENSE} file`);
  expected.set(`${SKILLS}/${source.license}`, license);

  for (const skill of source.skills) {
    const prefix = `${UPSTREAM_SKILLS}/${skill}/`;
    const files = [...blobs].filter(([path]) => path.startsWith(prefix));
    if (files.length === 0) throw new Error(`${where} has no skill named ${skill}`);
    for (const [path, sha] of files) {
      expected.set(`${SKILLS}/${skill}/${path.slice(prefix.length)}`, sha);
    }
  }
  return expected;
}

/** Compares the expected blobs with the local ones, both keyed by local path. */
export function findDifferences(expected, local) {
  const differences = [];
  for (const [path, sha] of expected) {
    if (!local.has(path)) differences.push(`${path} is missing here`);
    else if (local.get(path) !== sha) differences.push(`${path} differs from upstream`);
  }
  for (const path of local.keys()) {
    if (!expected.has(path)) differences.push(`${path} is not in the upstream commit`);
  }
  return differences;
}

function filesIn(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? filesIn(path) : [path];
  });
}

/** The local files of a source, hashed: its license and everything in its skill folders. */
function localFiles(source) {
  const paths = [
    join(ROOT, SKILLS, source.license),
    ...source.skills.flatMap((skill) => filesIn(join(ROOT, SKILLS, skill))),
  ].filter((path) => existsSync(path));
  return new Map(
    paths.map((path) => [relative(ROOT, path).split(sep).join('/'), gitBlobId(readFileSync(path))]),
  );
}

/** The upstream tree at the pinned commit. A token is optional, and only lifts the rate limit. */
async function upstreamTree({ repository, commit }) {
  const headers = {
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'cocotta-check-vendored-skills',
  };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const url = `https://api.github.com/repos/${repository}/git/trees/${commit}?recursive=1`;
  const response = await globalThis.fetch(url, { headers });
  if (!response.ok) throw new Error(`GitHub answered ${String(response.status)} for ${url}`);
  const { tree, truncated } = await response.json();
  if (truncated) throw new Error(`GitHub truncated the tree of ${repository} at ${commit}`);
  return tree;
}

async function main() {
  const failures = [];
  for (const source of parseThirdParty(readFileSync(THIRD_PARTY, 'utf8'))) {
    const expected = expectedFiles(source, await upstreamTree(source));
    const differences = findDifferences(expected, localFiles(source));
    failures.push(...differences);
    console.log(
      `${source.repository} at ${source.commit.slice(0, 7)}: ${String(source.skills.length)} ` +
        `skills, ${String(expected.size)} files, ${String(differences.length)} differences.`,
    );
  }

  if (failures.length > 0) {
    console.error('\nThird-party skills differ from their pinned commit (THIRD-PARTY.md):');
    for (const failure of failures) console.error(`  ${failure}`);
    console.error('Copy them again without changes, or update THIRD-PARTY.md after reading them.');
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
