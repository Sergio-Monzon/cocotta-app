import { runCreateInvitationCommand } from './create-invitation-command.js';

// `exitCode`, not `exit()`, so that everything still being written reaches the terminal.
process.exitCode = await runCreateInvitationCommand(process.env);
