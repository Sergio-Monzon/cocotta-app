// The web and the API live on different origins, locally and in production, so the browser only
// lets the page read a response that names its origin (ADR-0002).

function invalidOrigin(origin: string, reason: string): Error {
  return new Error(`CORS_ALLOWED_ORIGINS has an invalid origin, "${origin}": ${reason}.`);
}

function parseOrigin(origin: string): string {
  if (origin.includes('*')) {
    throw invalidOrigin(origin, 'wildcards are not allowed');
  }
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw invalidOrigin(origin, 'it needs a scheme and a host, as in https://example.com');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw invalidOrigin(origin, 'only http and https are allowed');
  }
  // What a browser sends: lowercase, with no path and no trailing slash. Anything else would never
  // match, and it is better to find that out when the server starts than from a blocked request.
  if (url.origin !== origin) {
    throw invalidOrigin(origin, `a browser would send "${url.origin}"`);
  }
  return origin;
}

/**
 * Reads the comma-separated allowlist. Empty or missing means that no origin is allowed. A value
 * that cannot be right throws, so that the server does not start with an allowlist nobody meant.
 */
export function parseAllowedOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '')
    .map(parseOrigin);
}

export function corsOptions(value: string | undefined): { origin: string[]; methods: string[] } {
  return {
    origin: parseAllowedOrigins(value),
    // Only what the API has today. A new method is added here along with its endpoint.
    methods: ['GET', 'HEAD'],
  };
}
