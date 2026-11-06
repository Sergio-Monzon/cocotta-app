import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  expectedFiles,
  findDifferences,
  gitBlobId,
  parseThirdParty,
} from '../check-vendored-skills.mjs';

const THIRD_PARTY = join(import.meta.dirname, '../../.claude/skills/THIRD-PARTY.md');
const COMMIT = 'c8a79627b59d72d764d6ab6f2c87c09a48169833';

const SOURCE = {
  repository: 'owner/skills',
  commit: COMMIT,
  license: 'LICENSE-owner-skills',
  skills: ['animate', 'break-ui'],
};

/** An upstream tree as GitHub's API lists it: blobs and the folders that hold them. */
const UPSTREAM = [
  { path: 'LICENSE', type: 'blob', sha: 'l1' },
  { path: 'README.md', type: 'blob', sha: 'r1' },
  { path: 'skills', type: 'tree', sha: 't0' },
  { path: 'skills/animate', type: 'tree', sha: 't1' },
  { path: 'skills/animate/SKILL.md', type: 'blob', sha: 'a1' },
  { path: 'skills/animate/RECIPES.md', type: 'blob', sha: 'a2' },
  { path: 'skills/break-ui/SKILL.md', type: 'blob', sha: 'b1' },
  { path: 'skills/prototype/SKILL.md', type: 'blob', sha: 'p1' },
];

describe('gitBlobId', () => {
  it('gives the identifier that `git hash-object` gives', () => {
    // Both values are Git's own: the empty blob, and the blob of "hello" and a line feed.
    expect(gitBlobId(Buffer.from(''))).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
    expect(gitBlobId(Buffer.from('hello\n'))).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
  });

  it('sees a change of line ending, which is a change of bytes', () => {
    expect(gitBlobId(Buffer.from('a\r\n'))).not.toBe(gitBlobId(Buffer.from('a\n')));
  });
});

describe('parseThirdParty', () => {
  it('reads the origin, the commit, the license and the included skills of THIRD-PARTY.md', async () => {
    const sources = parseThirdParty(await readFile(THIRD_PARTY, 'utf8'));

    expect(sources).toEqual([
      {
        repository: 'emilkowalski/skills',
        commit: COMMIT,
        license: 'LICENSE-emilkowalski-skills',
        skills: [
          'emil-design-eng',
          'animate',
          'animation-performance',
          'animation-vocabulary',
          'choreograph',
          'find-animation-opportunities',
          'review-animations',
          'break-ui',
        ],
      },
    ]);
  });

  it('fails when a source does not pin a full commit', () => {
    const markdown = [
      '## Someone',
      '| Origen | [`someone/skills`](https://github.com/someone/skills) |',
      '| Commit | `main` |',
      '| Licencia | MIT, copiada en [`LICENSE-someone`](LICENSE-someone) |',
      '### Incluidas',
      '| `animate` | Something |',
    ].join('\n');

    expect(() => parseThirdParty(markdown)).toThrow(/someone\/skills/);
  });

  it('fails when a source includes no skill', () => {
    const markdown = [
      '## Someone',
      '| Origen | [`someone/skills`](https://github.com/someone/skills) |',
      `| Commit | \`${COMMIT}\` |`,
      '| Licencia | MIT, copiada en [`LICENSE-someone`](LICENSE-someone) |',
    ].join('\n');

    expect(() => parseThirdParty(markdown)).toThrow(/someone\/skills/);
  });

  it('fails when the file names no source at all', () => {
    expect(() => parseThirdParty('# Skills de terceros\n')).toThrow(/no third-party source/);
  });
});

describe('expectedFiles', () => {
  it('maps each included skill and the license to its local path', () => {
    expect(Object.fromEntries(expectedFiles(SOURCE, UPSTREAM))).toEqual({
      '.claude/skills/LICENSE-owner-skills': 'l1',
      '.claude/skills/animate/SKILL.md': 'a1',
      '.claude/skills/animate/RECIPES.md': 'a2',
      '.claude/skills/break-ui/SKILL.md': 'b1',
    });
  });

  it('fails when an included skill does not exist upstream', () => {
    const source = { ...SOURCE, skills: ['animate', 'animat'] };

    expect(() => expectedFiles(source, UPSTREAM)).toThrow(/animat\b/);
  });

  it('fails when upstream has no license file', () => {
    const upstream = UPSTREAM.filter(({ path }) => path !== 'LICENSE');

    expect(() => expectedFiles(SOURCE, upstream)).toThrow(/LICENSE/);
  });
});

describe('findDifferences', () => {
  const expected = new Map([
    ['.claude/skills/animate/SKILL.md', 'a1'],
    ['.claude/skills/animate/RECIPES.md', 'a2'],
  ]);

  it('finds nothing when every file is the upstream blob', () => {
    expect(findDifferences(expected, new Map(expected))).toEqual([]);
  });

  it('reports a file whose bytes changed', () => {
    const local = new Map([...expected, ['.claude/skills/animate/SKILL.md', 'zz']]);

    expect(findDifferences(expected, local)).toEqual([
      '.claude/skills/animate/SKILL.md differs from upstream',
    ]);
  });

  it('reports a file that is missing here', () => {
    const local = new Map([['.claude/skills/animate/SKILL.md', 'a1']]);

    expect(findDifferences(expected, local)).toEqual([
      '.claude/skills/animate/RECIPES.md is missing here',
    ]);
  });

  it('reports a file that upstream does not have', () => {
    const local = new Map([...expected, ['.claude/skills/animate/NOTES.md', 'n1']]);

    expect(findDifferences(expected, local)).toEqual([
      '.claude/skills/animate/NOTES.md is not in the upstream commit',
    ]);
  });
});
