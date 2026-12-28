import { expect, test, type Page } from '@playwright/test';

import { signInWith } from '../support/accounts';
import { API_URL, EMULATOR_URL, WEB_URL } from '../support/environment';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';
import { expectAnsweredHome } from '../support/home';

// The content security policy of the web (ADR-0014, D-CSP), against the Compose build: the <meta>
// that the build writes, the three headers of nginx, and no violation on the screens that exist.
// Compose builds the web with the emulator and, by default, without Sentry.

const HOME = `${WEB_URL}/`;

/** What nginx sends with every file, as `public/_headers` makes Pages send it. */
const SECURITY_HEADERS = {
  'content-security-policy': "frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

/** The title of the screen that is open, its one `h1`. */
function screenTitle(page: Page) {
  return page.getByRole('main').getByRole('heading', { level: 1 });
}

/** The directives of a policy, by name, each with its sources. */
function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split(';').map((directive) => {
      const [name = '', ...sources] = directive.trim().split(/\s+/);
      return [name, sources];
    }),
  );
}

/**
 * Records every violation of the policy, in every document that the page loads: a listener on
 * `document` from before the first script of the page, which hands each one to the test. Also every
 * message of the console about the policy, as Chromium writes one for each thing it blocks.
 */
async function recordViolations(page: Page): Promise<string[]> {
  const reported: string[] = [];
  await page.exposeFunction('reportPolicyViolation', (violation: string) => {
    reported.push(violation);
  });
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) reported.push(message.text());
  });
  // Playwright adds this script through DevTools, so the policy of the page does not apply to it.
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const bridge = window as unknown as { reportPolicyViolation(text: string): Promise<void> };
      void bridge.reportPolicyViolation(`${event.effectiveDirective} refused ${event.blockedURI}`);
    });
  });
  return reported;
}

test.describe('The policy in the page', () => {
  test('comes in a <meta> before any script, with the origins of the Compose build', async ({
    page,
  }) => {
    const response = await page.goto('/');
    const html = (await response?.text()) ?? '';
    const policy =
      (await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')) ??
      '';
    const sources = directives(policy);

    expect(sources.get('default-src')).toEqual(["'self'"]);
    expect(sources.get('script-src')).toEqual(["'self'"]);
    expect(sources.get('style-src')).toEqual(["'self'"]);
    expect(sources.get('object-src')).toEqual(["'none'"]);
    expect(sources.get('base-uri')).toEqual(["'none'"]);
    expect(sources.get('frame-src')).toEqual(["'none'"]);
    expect(sources.get('connect-src')).toEqual(
      expect.arrayContaining([
        "'self'",
        API_URL,
        'https://identitytoolkit.googleapis.com',
        'https://securetoken.googleapis.com',
        EMULATOR_URL,
      ]),
    );
    expect(policy).not.toMatch(/unsafe-|\*|data:/);
    // Only for the photo that a person has just chosen, seen before it is sent (ADR-0016).
    const withBlobs = [...sources].filter(([, values]) => values.includes('blob:'));
    expect(withBlobs.map(([name]) => name)).toEqual(['img-src']);

    // A <meta> only applies to what comes after it, so it goes before every script and style.
    const order = await page.evaluate(() => {
      const children = [...document.head.children];
      return {
        policy: children.findIndex(
          (each) => each.getAttribute('http-equiv') === 'Content-Security-Policy',
        ),
        firstResource: children.findIndex((each) =>
          each.matches('script, link[rel="stylesheet"], link[rel="modulepreload"], style'),
        ),
      };
    });
    expect(order.policy).toBeGreaterThanOrEqual(0);
    expect(order.policy).toBeLessThan(order.firstResource);

    // Nothing in the page as nginx serves it needs an inline script or style.
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/);
    expect(html).not.toMatch(/<style[\s>]/);
    expect(html).not.toMatch(/\sstyle=/);
  });

  test('sends the three security headers with the page and every kind of file', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const entry = await page.locator('script[type="module"]').getAttribute('src');
    const paths = ['/', '/sign-in', '/theme.js', '/sw.js', '/manifest.webmanifest', entry ?? ''];

    for (const path of paths) {
      const response = await request.get(`${WEB_URL}${path}`);
      expect(response.status(), path).toBe(200);
      expect(response.headers(), path).toEqual(expect.objectContaining(SECURITY_HEADERS));
    }
  });
});

test.describe('What the browser blocks', () => {
  test('nothing on the home page, with its service worker, nor on c1', async ({ page }) => {
    const violations = await recordViolations(page);

    await page.goto('/');
    // The recipes of the API, from another origin (`connect-src`), with the fonts and the styles.
    await expectAnsweredHome(page);
    // The worker, registered by `registerSW.js` (`script-src` and `worker-src`).
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state))
      .toBe('activated');

    await page.goto('/sign-in');
    await expect(screenTitle(page)).toHaveText('Iniciar sesión');

    expect(violations).toEqual([]);
  });

  test.describe('with a session', () => {
    // The session and its screens, as in `session.spec.ts`: the worker has its own test above.
    test.use({ serviceWorkers: 'block' });

    test('nothing while signing in, in Ajustes, nor when the page opens again', async ({
      page,
    }) => {
      const violations = await recordViolations(page);

      // Signing in goes to the emulator, and `GET /me` to the API with the token.
      await answerReadmeOnboarding();
      await page.goto('/sign-in');
      await signInWith(page, await readmeCredentials());
      await expect(page).toHaveURL(HOME);

      await page.getByRole('link', { name: 'Perfil', exact: true }).click();
      await expect(page).toHaveURL(`${WEB_URL}/settings`);
      await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();

      // The SDK reads the session from IndexedDB and asks the emulator for the person again.
      await page.reload();
      await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Perfil', exact: true })).toBeVisible();

      expect(violations).toEqual([]);
    });
  });
});
