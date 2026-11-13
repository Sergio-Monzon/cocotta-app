// Cloud Run chooses the port and passes it in `PORT`. Compose sets it too.

const LOCAL_PORT = 3000;
const HIGHEST_PORT = 65_535;

/**
 * Reads `PORT`. Unset means 3000, the port of the local environment. Anything else must be a port
 * written in plain digits, from 1 to 65535. An empty value, a space, a sign or a decimal throws, so
 * that the server does not start on a port that nobody reaches.
 */
export function parsePort(value: string | undefined): number {
  if (value === undefined) return LOCAL_PORT;
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > HIGHEST_PORT) {
    throw new Error(
      `PORT has an invalid value, "${value}": it must be a whole number from 1 to 65535, as in 3000.`,
    );
  }
  return port;
}
