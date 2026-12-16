import { runDemoAccountsCommand } from './demo-accounts-command.js';

// `exitCode`, not `exit()`, so that everything still being written reaches the terminal.
process.exitCode = await runDemoAccountsCommand(process.argv.slice(2), process.env);
