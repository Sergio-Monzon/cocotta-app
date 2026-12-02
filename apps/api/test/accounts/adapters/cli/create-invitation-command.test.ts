import { describe, expect, it } from 'vitest';

import { runCreateInvitationCommand } from '../../../../src/accounts/adapters/cli/create-invitation-command.js';
import { recordingOutput } from '../../../support/recording-output.js';

// Without Docker: only what the command does before it connects. What it stores is tested against a
// real Postgres, in `test/integration/accounts/create-invitation.test.ts`.

describe('The command that creates an invitation, before it connects', () => {
  it('needs DATABASE_URL, and says so with its code', async () => {
    const output = recordingOutput();

    const exitCode = await runCreateInvitationCommand({}, output);

    expect(exitCode).toBe(1);
    expect(output.text()).toContain('DATABASE_URL_MISSING');
    expect(output.text()).not.toMatch(/[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}/);
  });

  it('never repeats a DATABASE_URL that it cannot use, with its password', async () => {
    const output = recordingOutput();

    const exitCode = await runCreateInvitationCommand(
      { DATABASE_URL: 'mysql://cocotta:a-password-to-hide@localhost/cocotta' },
      output,
    );

    expect(exitCode).toBe(1);
    expect(output.text()).toContain('DATABASE_URL_INVALID');
    expect(output.text()).not.toContain('a-password-to-hide');
  });
});
