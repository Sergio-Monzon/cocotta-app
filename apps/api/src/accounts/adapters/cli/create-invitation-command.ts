import {
  type CommandOutput,
  type Environment,
  messageOf,
} from '../../../shared/cli/command-output.js';
import { type Clock, systemClock } from '../../../shared/clock/clock.js';
import { createDatabase } from '../../../shared/database/database.js';
import { parseDatabaseUrl } from '../../../shared/database/database-url.js';
import { codeOf } from '../../../shared/errors/coded-error.js';
import { CreateInvitation } from '../../application/use-cases/create-invitation.js';
import { nodeRandomBytes, sha256InvitationCodeHash } from '../crypto/node-crypto.js';
import { KyselyInvitationStore } from '../persistence/kysely-invitation-store.js';

/**
 * The command line behind `npm run invitation:create`, with which the PO creates one invitation
 * code (D-INVITECODE, T9). It needs only `DATABASE_URL`, and prints the code once: the table keeps
 * only its SHA-256, so nobody can show it again. It never prints the URL. Returns the exit code.
 */
export async function runCreateInvitationCommand(
  env: Environment,
  output: CommandOutput = console,
  clock: Clock = systemClock,
): Promise<number> {
  let connectionString: string;
  try {
    connectionString = parseDatabaseUrl(env.DATABASE_URL);
  } catch (error) {
    // A coded error, whose code names the variable and never holds its value.
    output.error(
      `Usage: DATABASE_URL=<connection string> invitation:create (${String(codeOf(error))}).`,
    );
    return 1;
  }

  const db = createDatabase(connectionString);
  try {
    const store = new KyselyInvitationStore(db);
    const { code, expiresAt } = await new CreateInvitation(
      store,
      sha256InvitationCodeHash,
      nodeRandomBytes,
      clock,
    ).execute();
    output.log(
      [
        'New invitation code. It is shown only this once: the database keeps only its SHA-256.',
        '',
        `  ${code}`,
        '',
        `It signs up one account, until ${expiresAt.toISOString()} (14 days).`,
      ].join('\n'),
    );
    return 0;
  } catch (error) {
    // The error of `pg`, which names the host or the user at most: the statement only sends the hash
    // and two instants, and the password of the URL is never in its messages.
    output.error(`No invitation was created. ${messageOf(error)}`);
    return 1;
  } finally {
    await db.destroy();
  }
}
