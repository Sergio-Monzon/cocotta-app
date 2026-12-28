import { createServer } from 'node:http';
import { promisify } from 'node:util';

import { expect, test } from '@playwright/test';

import { HEALTH_URL, WEB_URL } from '../support/environment';
import { expectAnsweredHome, PUBLIC_RECIPES_URL } from '../support/home';

// Same machine, another port, so another origin, and one that `compose.yaml` does not list. The
// port is fixed so that the origin can be named: adding it to the allowlist must fail this test.
const OUTSIDE_PORT = 8081;

/**
 * Serves an empty page from an origin outside the allowlist. It stays on 127.0.0.1 on purpose, like
 * the API: a public origin calling this machine would also meet the browser's local network rules,
 * and the test would no longer be about CORS alone.
 */
async function startOutsideOrigin(): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><title>Outside the allowlist</title>');
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(OUTSIDE_PORT, '127.0.0.1', resolve);
  });
  return {
    url: `http://127.0.0.1:${String(OUTSIDE_PORT)}/`,
    close: async () => {
      server.closeAllConnections();
      await promisify(server.close.bind(server))();
    },
  };
}

// `main.ts` hands the allowlist from `compose.yaml` to the API, and the browser enforces it
// (ADR-0002). Only a browser can show this: `curl` reads the answer from anywhere.
test.describe('CORS in the browser', () => {
  test("lets the web's own origin read the answer", async ({ page }) => {
    const answer = page.waitForResponse(PUBLIC_RECIPES_URL, { timeout: 30_000 });

    await page.goto('/');

    // The API names the exact origin of the web, never a wildcard.
    expect((await answer).headers()['access-control-allow-origin']).toBe(WEB_URL);
    await expectAnsweredHome(page);
  });

  test('stops a page from another origin from reading the answer', async ({ page }) => {
    const outside = await startOutsideOrigin();
    try {
      await page.goto(outside.url);

      const outcome = await page.evaluate(async (url) => {
        // Without CORS the request still reaches the API, but the page gets an opaque answer that
        // it cannot read. That proves the API is there, and that only the reading is refused.
        const { type } = await fetch(url, { mode: 'no-cors' });
        try {
          await fetch(url);
          return { noCors: type, readable: true };
        } catch {
          return { noCors: type, readable: false };
        }
      }, HEALTH_URL);

      expect(outcome).toEqual({ noCors: 'opaque', readable: false });
    } finally {
      await outside.close();
    }
  });
});
