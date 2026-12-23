import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// The headers of the web in its two hosts: Cloudflare Pages in production, which applies
// `public/_headers` (Vite copies it into `dist`), and nginx in the Compose environment, with
// `docker/web/nginx.conf`. Both must send the same ones (the rules of the web).
const HEADERS_FILE = readFileSync(join(import.meta.dirname, '../../public/_headers'), 'utf8');
const NGINX_FILE = readFileSync(
  join(import.meta.dirname, '../../../../docker/web/nginx.conf'),
  'utf8',
);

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
function onPages(path: string, header: string): string | undefined {
  let value: string | undefined;
  for (const rule of parseRules(HEADERS_FILE).filter((each) => each.path.test(path))) {
    if (rule.detached.includes(header)) value = undefined;
    const added = rule.headers.get(header);
    if (added !== undefined) value = value === undefined ? added : `${value}, ${added}`;
  }
  return value;
}

/** A directive of nginx, with its arguments and, for a block such as `location`, what it holds. */
interface Directive {
  name: string;
  args: string[];
  block: Directive[] | undefined;
}

/** The words of an nginx file, without comments: a quoted value is one word, without its quotes. */
function tokens(text: string): string[] {
  const found = text.replace(/#.*$/gm, '').match(/"[^"]*"|'[^']*'|[{};]|[^\s{};]+/g) ?? [];
  return found.map((each) => (/^["'].*["']$/.test(each) ? each.slice(1, -1) : each));
}

/** Reads the directives of an nginx file, with the blocks inside each other. */
function parseNginx(words: string[]): Directive[] {
  const directives: Directive[] = [];
  while (words.length > 0) {
    const word = words.shift() ?? '';
    if (word === '}') break;
    const args: string[] = [];
    while (words.length > 0 && !['{', ';'].includes(words[0] ?? '')) args.push(words.shift() ?? '');
    const ending = words.shift();
    directives.push({ name: word, args, block: ending === '{' ? parseNginx(words) : undefined });
  }
  return directives;
}

/** Each `add_header` of a block, by its name in lowercase. */
function addedHeaders(block: Directive[]): Map<string, string> {
  return new Map(
    block
      .filter((directive) => directive.name === 'add_header')
      .map((directive) => [directive.args[0]?.toLowerCase() ?? '', directive.args[1] ?? '']),
  );
}

const SERVER = parseNginx(tokens(NGINX_FILE)).find((each) => each.name === 'server')?.block ?? [];

/**
 * nginx answers `path` from one `location`: an exact one (`=`) first, and otherwise the one with the
 * longest prefix. A `location` with any `add_header` of its own sends only those, and none of the
 * `server` block, so each one has to repeat every header.
 */
function onNginx(path: string, header: string): string | undefined {
  const locations = SERVER.filter((each) => each.name === 'location');
  const exact = locations.find((each) => each.args[0] === '=' && each.args[1] === path);
  const prefix = locations
    .filter((each) => each.args.length === 1 && path.startsWith(each.args[0] ?? ''))
    .sort((a, b) => (b.args[0]?.length ?? 0) - (a.args[0]?.length ?? 0))[0];
  const own = addedHeaders((exact ?? prefix)?.block ?? []);
  return (own.size > 0 ? own : addedHeaders(SERVER)).get(header);
}

const HOSTS = [
  ['Cloudflare Pages', onPages],
  ['nginx', onNginx],
] as const;

const PATHS = [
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
] as const;

describe.each(HOSTS)('the cache policy on %s', (_host, headerFor) => {
  it.each(PATHS)('sends %s with Cache-Control %j', (path, expected) => {
    expect(headerFor(path, 'cache-control')).toBe(expected);
  });
});

// What a <meta> cannot set goes in these headers, on every path (ADR-0014, D-CSP).
const SECURITY_HEADERS = [
  // No other site may show the web in a frame: `frame-ancestors` only works as a header.
  ['content-security-policy', "frame-ancestors 'none'"],
  // The browser takes the type that the server sends, and never guesses another.
  ['x-content-type-options', 'nosniff'],
  // Another origin, such as the API, only learns the origin of the page, never its path.
  ['referrer-policy', 'strict-origin-when-cross-origin'],
] as const;

// The demo is a rehearsal, and it does not want to be found in a search engine (D-NOINDEX, ADR-0018 § 6).
describe.each(HOSTS)('the search engines on %s', (_host, headerFor) => {
  it.each(PATHS.map(([path]) => path))('asks them not to show %s', (path) => {
    expect(headerFor(path, 'x-robots-tag')).toBe('noindex');
  });
});

describe('what goes with asking the search engines not to show the demo', () => {
  // One that cannot come in never reads the header, and can show the address all the same.
  it('lets them in, so that they read it', () => {
    const robots = readFileSync(join(import.meta.dirname, '../../public/robots.txt'), 'utf8');

    expect(robots).toBe('User-agent: *\nAllow: /\n');
  });

  // ADR-0007: the two go away together, the day that the web is launched.
  it('leaves out of the score of Lighthouse only whether they may show it', () => {
    const { ci } = JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../../../tools/lighthouse/lighthouserc.json'),
        'utf8',
      ),
    ) as { ci: { collect: { settings?: { skipAudits?: string[] } } } };

    expect(ci.collect.settings).toEqual({ skipAudits: ['is-crawlable'] });
  });
});

describe.each(HOSTS)('the security headers on %s', (_host, headerFor) => {
  describe.each(PATHS.map(([path]) => path))('for %s', (path) => {
    it.each(SECURITY_HEADERS)('sends %s: %s', (header, expected) => {
      expect(headerFor(path, header)).toBe(expected);
    });
  });
});
