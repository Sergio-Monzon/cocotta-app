import type { Plugin } from 'vite';

// The content security policy of the web (ADR-0014, D-CSP): the browser refuses every script,
// style, image, font, connection or frame that the policy does not list. It goes in a `<meta>` of
// the built `index.html`, with the origins of that build, so that the public demo, Compose and the
// CI each list only their own. Only `vite.config.ts` uses this file, when the web is built, like
// `build-defines.ts`. What a `<meta>` cannot carry, `frame-ancestors`, is a header of
// `public/_headers` and `docker/web/nginx.conf`. A new origin goes here, with its test.

/** The other origins that the built page talks to, from the settings that the build checked. */
export interface PolicySources {
  /** `VITE_API_BASE_URL`, as the build reads it. Only its origin goes in the policy. */
  readonly apiBaseUrl: string;
  /** `VITE_PHOTO_STORAGE_URL`, where the browser finds the photos (ADR-0016). Only its origin goes. */
  readonly photoStorageUrl: string;
  /** `host:port` of the Auth emulator, only in local and in the CI (ADR-0011). */
  readonly emulatorHost: string | undefined;
  /** The DSN of Sentry, only in a build that reports errors (ADR-0006). */
  readonly sentryDsn: string | undefined;
}

const SELF = "'self'";
const NONE = "'none'";

/**
 * Identity Platform, where `@firebase/auth` 1.13.11 sends the requests of the web: signing in, the
 * verification email and reading the person again go to `identitytoolkit`, and each new token to
 * `securetoken`. With the emulator, both go to the emulator's address instead.
 */
const IDENTITY_PLATFORM = [
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com',
];

/**
 * An origin as a source of the policy can name it: http or https, a host name or an IPv4 address,
 * and maybe a port. The grammar of CSP has no IPv6 address, so a build that needs one stops.
 */
const SOURCE_ORIGIN = /^https?:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*(?::\d+)?$/;

/** The origin of `address`, or an error that names the variable without repeating its value. */
function originOf(variable: string, address: string): string {
  let origin = '';
  try {
    // No path, query or user: the origin is all that the policy compares.
    origin = new URL(address).origin;
  } catch {
    // Not a URL, which the check below refuses.
  }
  if (!SOURCE_ORIGIN.test(origin)) {
    throw new Error(
      `${variable} has no origin that a content security policy can name: it must be an http or ` +
        'https address with a host name or an IPv4 address (ADR-0014).',
    );
  }
  return origin;
}

/**
 * The policy of the built page, each directive with its sources, always in the same order. Two
 * change from one build to another: `connect-src`, with the API, Identity Platform, Sentry with a
 * DSN and the emulator when the build names it; and `img-src`, with the storage of the photos.
 */
export function contentSecurityPolicy(sources: PolicySources): string {
  const connect = [SELF, originOf('VITE_API_BASE_URL', sources.apiBaseUrl), ...IDENTITY_PLATFORM];
  if (sources.sentryDsn !== undefined) {
    connect.push(originOf('VITE_SENTRY_DSN', sources.sentryDsn));
  }
  if (sources.emulatorHost !== undefined) {
    // The SDK calls the emulator over http, as `connectAuthEmulator` gets it (ADR-0011).
    connect.push(originOf('VITE_FIREBASE_AUTH_EMULATOR_HOST', `http://${sources.emulatorHost}`));
  }

  const directives: readonly (readonly [string, readonly string[]])[] = [
    ['default-src', [SELF]],
    // Only the files of the build and `theme.js`: no inline script and no `eval`.
    ['script-src', [SELF]],
    // Only the stylesheets of the build. A `style` set from a script, as React and `theme.js` do,
    // is not an inline style, and the policy lets it be.
    ['style-src', [SELF]],
    // The photos of the recipes come straight from their storage, with a signed link (ADR-0016).
    // `blob:` is the photo that a person has just chosen, shown before it is sent.
    ['img-src', [SELF, 'blob:', originOf('VITE_PHOTO_STORAGE_URL', sources.photoStorageUrl)]],
    ['font-src', [SELF]],
    ['connect-src', connect],
    ['manifest-src', [SELF]],
    // The service worker, `/sw.js`.
    ['worker-src', [SELF]],
    ['object-src', [NONE]],
    // No `<base>`, which would send every relative address of the page somewhere else.
    ['base-uri', [NONE]],
    ['frame-src', [NONE]],
    ['form-action', [SELF]],
  ];
  return directives.map(([name, values]) => [name, ...values].join(' ')).join('; ');
}

/** The charset declaration, with its indentation, which the policy follows. */
const CHARSET = /^([ \t]*)(<meta charset="[^"]*"\s*\/?>)/m;

/**
 * `html` with the policy in a `<meta>` right after the charset, so that it applies before any
 * script or style of the page. The policy never has a double quote, so it goes in the attribute as
 * it is.
 */
export function withContentSecurityPolicy(html: string, policy: string): string {
  if (!CHARSET.test(html)) {
    throw new Error(
      'index.html has no <meta charset>, which the content security policy follows (ADR-0014).',
    );
  }
  return html.replace(
    CHARSET,
    (_found, indent: string, charset: string) =>
      `${indent}${charset}\n${indent}<meta http-equiv="Content-Security-Policy" content="${policy}" />`,
  );
}

/**
 * Writes the policy into `index.html` when the web is built, and only then: Vite serves `pnpm
 * dev:web` with inline code for hot reloading, which the policy would refuse (ADR-0014). It runs
 * after the other plugins, on the page as the build leaves it.
 */
export function contentSecurityPolicyPlugin(policy: string): Plugin {
  return {
    name: 'cocotta:content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => withContentSecurityPolicy(html, policy),
    },
  };
}
