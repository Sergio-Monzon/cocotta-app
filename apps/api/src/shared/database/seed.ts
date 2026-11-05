import { runSeedCommand } from './seed-runner.js';

// `exitCode`, not `exit()`, so that everything still being written reaches the terminal.
process.exitCode = await runSeedCommand(process.argv.slice(2), process.env);
