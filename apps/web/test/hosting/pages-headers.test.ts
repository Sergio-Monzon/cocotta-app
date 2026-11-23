import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// Vite copies it from `public` into `dist`, and Cloudflare Pages applies it to what it serves.
const HEADERS_FILE = readFileSync(join(import.meta.dirname, '../../public/_headers'), 'utf8');

interface Rule {
  path: RegExp;
  detached: string[];
  headers: Map<string, string>;
}

/** Reads the file as Pages documents it: a path, then its headers, indented, below it. */
function parseRules(text: string): Rule[] {
  const rules: Rule[] = [];
  for (const line of text.split('\n').map((each) => each.trim())) {
    if (line === '' || line.startsWith('#')) continue;
    if (line.startsWith('/')) {
      // A splat, `*`, matches any characters, slashes too. Everything else is literal.
      const literal = line.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
      rules.push({ path: new RegExp(`^${literal.join('.*')}$`), detached: [], headers: new Map() });
    } else if (line.startsWith('! ')) {
      rules.at(-1)?.detached.push(line.slice(2).toLowerCase());
    } else {
      const [name = '', ...value] = line.split(':');
      rules.at(-1)?.headers.set(name.trim().toLowerCase(), value.join(':').trim());
    }
  }
  return rules;
}

/**
 * Pages applies every rule that matches, in the order of the file. When two of them set the same
 * header, it sends both values joined with a comma, unless the later one first detaches the header
 * with `! Name`. Pages matches the path that was asked for, also when it answers with another file.
 */
function cacheControlFor(path: string): string | undefined {
  let value: string | undefined;
  for (const rule of parseRules(HEADERS_FILE).filter((each) => each.path.test(path))) {
    if (rule.detached.includes('cache-control')) value = undefined;
    const added = rule.headers.get('cache-control');
    if (added !== undefined) value = value === undefined ? added : `${value}, ${added}`;
  }
  return value;
}

// The same policy as `docker/web/nginx.conf`, which serves these files locally.
describe('the cache policy on Cloudflare Pages', () => {
  it.each([
    // The name of a built file includes a hash of its content.
    ['/assets/index-abc123.js', 'public, max-age=31536000, immutable'],
    // These keep their name between versions, so the browser has to ask each time.
    ['/', 'no-cache'],
    // Pages redirects it to `/`, and the redirect carries the headers too.
    ['/index.html', 'no-cache'],
    ['/sw.js', 'no-cache'],
    // The script that sets the theme before the first paint (ADR-0010): an old one would read the
    // choices of ACC-1 in an old way.
    ['/theme.js', 'no-cache'],
    ['/manifest.webmanifest', 'no-cache'],
    // A route of the app. With no `404.html` at the top of the build, Pages answers with `index.html`.
    ['/recipes/1', 'no-cache'],
  ])('sends %s with Cache-Control %j', (path, expected) => {
    expect(cacheControlFor(path)).toBe(expected);
  });
});
