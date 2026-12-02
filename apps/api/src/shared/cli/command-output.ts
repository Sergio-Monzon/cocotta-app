// Where a command of the API writes, as `console` does: the terminal of whoever runs it. A test
// passes its own, to read what the command said.

export interface CommandOutput {
  log(message: string): void;
  error(message: string): void;
}

/** Environment variables, as `process.env` holds them. */
export type Environment = Readonly<Record<string, string | undefined>>;

/** The text of an error for the terminal. Only for errors that hold no secret. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
