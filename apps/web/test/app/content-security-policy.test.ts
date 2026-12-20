import { resolveConfig, type IndexHtmlTransformContext, type Plugin } from 'vite';
import { describe, expect, it } from 'vitest';

import {
  contentSecurityPolicy,
  contentSecurityPolicyPlugin,
  withContentSecurityPolicy,
  type PolicySources,
} from '../../src/app/content-security-policy';

// The content security policy of the built page (ADR-0014, D-CSP).

/** A build for people: the API on its own origin, with no emulator and without Sentry. */
const PUBLIC: PolicySources = {
  apiBaseUrl: 'https://api.cocotta.test',
  photoStorageUrl: 'https://photos.cocotta.test',
  emulatorHost: undefined,
  sentryDsn: undefined,
};

/** The build of Compose and the CI: the API and the Auth emulator on this machine. */
const LOCAL: PolicySources = {
  apiBaseUrl: 'http://127.0.0.1:3000',
  photoStorageUrl: 'http://127.0.0.1:9000',
  emulatorHost: '127.0.0.1:9099',
  sentryDsn: undefined,
};

// Made up. A DSN only lets someone send events, so it is public by design (ADR-0006).
const DSN = 'https://public-key@o1.ingest.de.sentry.io/3';

const IDENTITY_PLATFORM = [
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com',
];

/** The directives of a policy, by name, each with its sources in order. */
function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split('; ').map((directive) => {
      const [name = '', ...sources] = directive.split(' ');
      return [name, sources];
    }),
  );
}

function connectSources(sources: PolicySources): string[] | undefined {
  return directives(contentSecurityPolicy(sources)).get('connect-src');
}

/** What `contentSecurityPolicy` throws for `sources`, as a text. */
function refusal(sources: PolicySources): string {
  try {
    contentSecurityPolicy(sources);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return 'nothing';
}

describe('contentSecurityPolicy', () => {
  it('writes the whole policy of a build for people', () => {
    expect(contentSecurityPolicy(PUBLIC)).toBe(
      "default-src 'self'; script-src 'self'; style-src 'self'; " +
        "img-src 'self' blob: https://photos.cocotta.test; " +
        "font-src 'self'; connect-src 'self' https://api.cocotta.test " +
        'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; ' +
        "manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; " +
        "frame-src 'none'; form-action 'self'",
    );
  });

  it.each([
    ['a build for people', PUBLIC],
    ['the build of Compose', LOCAL],
    ['a build with Sentry', { ...PUBLIC, sentryDsn: DSN }],
  ])('names each directive once, always in the same order, in %s', (_name, sources) => {
    expect([...directives(contentSecurityPolicy(sources)).keys()]).toEqual([
      'default-src',
      'script-src',
      'style-src',
      'img-src',
      'font-src',
      'connect-src',
      'manifest-src',
      'worker-src',
      'object-src',
      'base-uri',
      'frame-src',
      'form-action',
    ]);
  });

  it.each([
    'default-src',
    'script-src',
    'style-src',
    'font-src',
    'manifest-src',
    'worker-src',
    'form-action',
  ])('takes %s only from the page itself', (directive) => {
    expect(directives(contentSecurityPolicy(LOCAL)).get(directive)).toEqual(["'self'"]);
  });

  // ADR-0016: each photo comes straight from the storage, with a signed link.
  it('takes images from the page and the storage of the photos, by its origin alone', () => {
    const policy = contentSecurityPolicy({
      ...PUBLIC,
      photoStorageUrl: 'https://photos.cocotta.test/recipe-photos?signature=x',
    });

    expect(directives(policy).get('img-src')).toEqual([
      "'self'",
      // The photo that a person has just chosen, which the page shows before it is sent.
      'blob:',
      'https://photos.cocotta.test',
    ]);
  });

  it.each(['object-src', 'base-uri', 'frame-src'])(
    'allows no source at all for %s',
    (directive) => {
      expect(directives(contentSecurityPolicy(LOCAL)).get(directive)).toEqual(["'none'"]);
    },
  );

  it.each([
    ['a build for people', PUBLIC],
    ['the build of Compose', LOCAL],
    ['a build with Sentry', { ...PUBLIC, sentryDsn: DSN }],
    ['the build of Compose with Sentry', { ...LOCAL, sentryDsn: DSN }],
  ])(
    'never allows inline code, eval, data or any host in %s, and blobs only as images',
    (_name, sources) => {
      const policy = contentSecurityPolicy(sources);

      expect(policy).not.toMatch(/unsafe-|strict-dynamic|nonce-|sha\d+-|\*|data:/);
      const withBlobs = [...directives(policy)].filter(([, values]) => values.includes('blob:'));
      expect(withBlobs.map(([name]) => name)).toEqual(['img-src']);
      // A <meta> cannot carry them: the browser ignores them there and says so in the console.
      expect(policy).not.toMatch(/frame-ancestors|report-uri|report-to|sandbox/);
    },
  );

  it('lets the page connect only to itself, the API and Identity Platform', () => {
    expect(connectSources(PUBLIC)).toEqual([
      "'self'",
      'https://api.cocotta.test',
      ...IDENTITY_PLATFORM,
    ]);
  });

  it.each([
    ['with a path', 'https://api.cocotta.test/v1/', 'https://api.cocotta.test'],
    ['with a port', 'http://127.0.0.1:3000', 'http://127.0.0.1:3000'],
    [
      'with the default port of https',
      'https://api.cocotta.test:443/v1',
      'https://api.cocotta.test',
    ],
    ['with a query and a fragment', 'https://api.cocotta.test/?a=1#b', 'https://api.cocotta.test'],
    ['in capital letters', 'HTTPS://API.Cocotta.TEST/', 'https://api.cocotta.test'],
  ])('names only the origin of the API, also %s', (_name, apiBaseUrl, origin) => {
    expect(connectSources({ ...PUBLIC, apiBaseUrl })?.[1]).toBe(origin);
  });

  it('adds the origin of Sentry with a DSN, without its key or its project', () => {
    const policy = contentSecurityPolicy({ ...PUBLIC, sentryDsn: DSN });

    expect(connectSources({ ...PUBLIC, sentryDsn: DSN })).toEqual([
      "'self'",
      'https://api.cocotta.test',
      ...IDENTITY_PLATFORM,
      'https://o1.ingest.de.sentry.io',
    ]);
    expect(policy).not.toContain('public-key');
    expect(policy).not.toContain('/3');
  });

  it('leaves Sentry out without a DSN', () => {
    expect(contentSecurityPolicy(PUBLIC)).not.toContain('sentry');
    expect(contentSecurityPolicy(LOCAL)).not.toContain('sentry');
  });

  it.each([
    ['an IPv4 address', '127.0.0.1:9099', 'http://127.0.0.1:9099'],
    ['a host name', 'localhost:9099', 'http://localhost:9099'],
  ])(
    'adds the emulator over http when the build names it with %s',
    (_name, emulatorHost, origin) => {
      expect(connectSources({ ...LOCAL, emulatorHost })).toEqual([
        "'self'",
        'http://127.0.0.1:3000',
        ...IDENTITY_PLATFORM,
        origin,
      ]);
    },
  );

  it('never names an emulator when the build has no host for it', () => {
    const policy = contentSecurityPolicy({ ...LOCAL, emulatorHost: undefined });

    expect(policy).not.toContain('9099');
    expect(policy).not.toContain('undefined');
    expect(connectSources({ ...LOCAL, emulatorHost: undefined })).toEqual([
      "'self'",
      'http://127.0.0.1:3000',
      ...IDENTITY_PLATFORM,
    ]);
  });

  it('puts Sentry before the emulator when the build has both', () => {
    expect(connectSources({ ...LOCAL, sentryDsn: DSN })?.slice(-2)).toEqual([
      'https://o1.ingest.de.sentry.io',
      'http://127.0.0.1:9099',
    ]);
  });

  it.each([
    ['VITE_API_BASE_URL', 'an address with no scheme', { apiBaseUrl: 'api.cocotta.test' }],
    ['VITE_API_BASE_URL', 'an address that is not http', { apiBaseUrl: 'ftp://api.cocotta.test' }],
    ['VITE_API_BASE_URL', 'an empty address', { apiBaseUrl: '' }],
    ['VITE_API_BASE_URL', 'an IPv6 address', { apiBaseUrl: 'http://[::1]:3000' }],
    ['VITE_PHOTO_STORAGE_URL', 'an empty address', { photoStorageUrl: '' }],
    ['VITE_SENTRY_DSN', 'a DSN with an IPv6 address', { sentryDsn: 'https://key@[::1]/3' }],
    ['VITE_FIREBASE_AUTH_EMULATOR_HOST', 'an IPv6 emulator', { emulatorHost: '[::1]:9099' }],
  ])('stops the build when %s has %s, which a policy cannot name', (variable, _name, wrong) => {
    expect(refusal({ ...LOCAL, ...wrong })).toMatch(
      new RegExp(`^${variable} has no origin that a content security policy can name`),
    );
  });

  it('names the variable that is wrong, but never repeats its value', () => {
    const message = refusal({ ...PUBLIC, apiBaseUrl: 'ftp://secret-looking.example' });

    expect(message).toMatch(/\(ADR-0014\)\.$/);
    expect(message).not.toContain('secret-looking');
  });
});

/** The page as `index.html` has it, with what Vite and the PWA add at build. */
const INDEX_HTML = [
  '<!doctype html>',
  '<html lang="es">',
  '  <head>',
  '    <meta charset="UTF-8" />',
  '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
  '    <title>Cocotta</title>',
  '    <script src="/theme.js"></script>',
  '    <script type="module" crossorigin src="/assets/index-abc123.js"></script>',
  '  </head>',
  '  <body>',
  '    <div id="root"></div>',
  '  </body>',
  '</html>',
].join('\n');

const POLICY = contentSecurityPolicy(LOCAL);

/** The tag that holds the policy, as the browser reads it. */
function policyTag(html: string): HTMLMetaElement | null {
  return new DOMParser()
    .parseFromString(html, 'text/html')
    .querySelector('meta[http-equiv="Content-Security-Policy"]');
}

describe('withContentSecurityPolicy', () => {
  it('writes the policy in a <meta> that the browser reads as it is', () => {
    expect(policyTag(withContentSecurityPolicy(INDEX_HTML, POLICY))?.content).toBe(POLICY);
  });

  it('puts it right after the charset, so it applies before any script or style', () => {
    const head = new DOMParser().parseFromString(
      withContentSecurityPolicy(INDEX_HTML, POLICY),
      'text/html',
    ).head;

    expect(head.children[0]?.getAttribute('charset')).toBe('UTF-8');
    expect(head.children[1]?.getAttribute('http-equiv')).toBe('Content-Security-Policy');
  });

  it('adds one line, with the indentation of the charset, and changes nothing else', () => {
    const lines = withContentSecurityPolicy(INDEX_HTML, POLICY).split('\n');

    expect(lines[4]).toBe(`    <meta http-equiv="Content-Security-Policy" content="${POLICY}" />`);
    expect(lines.toSpliced(4, 1).join('\n')).toBe(INDEX_HTML);
  });

  it('stops the build when the page has no charset to follow', () => {
    expect(() =>
      withContentSecurityPolicy(INDEX_HTML.replace('<meta charset="UTF-8" />', ''), POLICY),
    ).toThrow(/index\.html has no <meta charset>.*\(ADR-0014\)/);
  });
});

const PLUGIN_NAME = 'cocotta:content-security-policy';

/** The plugins that Vite keeps for `command`, as it resolves a configuration with this one. */
async function resolvedPlugins(command: 'build' | 'serve'): Promise<readonly Plugin[]> {
  const config = await resolveConfig(
    { configFile: false, logLevel: 'silent', plugins: [contentSecurityPolicyPlugin(POLICY)] },
    command,
  );
  return config.plugins.filter((plugin) => plugin.name === PLUGIN_NAME);
}

/** Runs the hook that Vite runs on `index.html`. */
function transform(plugin: Plugin | undefined, html: string): unknown {
  const hook = plugin?.transformIndexHtml;
  const handler = typeof hook === 'function' ? hook : hook?.handler;
  if (handler === undefined) return undefined;
  const context: IndexHtmlTransformContext = { path: '/index.html', filename: 'index.html' };
  // Vite calls it with its plugin context as `this`, which the hook of this plugin does not use.
  return Reflect.apply(handler, undefined, [html, context]);
}

describe('contentSecurityPolicyPlugin', () => {
  it('writes the policy into index.html when Vite builds the web', async () => {
    const [plugin] = await resolvedPlugins('build');

    expect(policyTag(String(await transform(plugin, INDEX_HTML)))?.content).toBe(POLICY);
  });

  it('runs after the other plugins, on the page as the build leaves it', async () => {
    const [plugin] = await resolvedPlugins('build');
    const hook = plugin?.transformIndexHtml;

    expect(typeof hook === 'object' ? hook.order : undefined).toBe('post');
  });

  // Vite serves `pnpm dev:web` with inline code for hot reloading, which the policy would refuse.
  it('leaves pnpm dev:web without a policy', async () => {
    expect(await resolvedPlugins('serve')).toEqual([]);
  });
});
