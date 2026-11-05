import { HEALTH_URL, WEB_URL } from './support/environment';

/**
 * Runs once, before any test. If the Compose environment does not answer, the whole run fails here
 * with a message that says what to do. Nothing is skipped: a test that cannot reach the page must
 * never count as a pass.
 */
export default async function globalSetup(): Promise<void> {
  for (const url of [HEALTH_URL, WEB_URL]) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`it answered with HTTP ${String(response.status)}`);
    } catch (error) {
      throw new Error(
        `The Compose environment does not answer at ${url}. Start it with ` +
          '"docker compose up -d --build --wait", or run "pnpm test:e2e", which starts it first.',
        { cause: error },
      );
    }
  }
}
