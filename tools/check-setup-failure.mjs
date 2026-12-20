// Proves that a failed `migrate`, `seed` or `demo-accounts` keeps the API from starting (ADR-0005).
//
// `compose.yaml` makes the API wait until every one-shot step ends with 0. If that wiring were lost,
// a broken migration would leave an API running against a database without its schema, and every
// other test could still pass. For each step, this replaces what it runs with a failure, brings
// the API up, and expects Compose to fail and the API never to have started.
//
// It reuses the images that are already built, and builds them if they are missing. It refuses to
// run while the project has containers, because it removes everything it starts, volumes included.
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const ROOT = join(import.meta.dirname, '..');
/** The one-shot steps that the API waits for in `compose.yaml`, in the order they run. */
export const SETUP_STEPS = ['migrate', 'seed', 'demo-accounts', 'photo-bucket'];
/** Docker's state for a container that was created and never started. */
const NEVER_STARTED = 'created';
const INJECTED_EXIT_CODE = 1;

/** What went wrong in one control, or nothing if the API stayed down for the right reason. */
export function judgeSetupFailure({ step, upExitCode, containers }) {
  const problems = [];
  const failedStep = containers.find(({ Service }) => Service === step);
  const api = containers.find(({ Service }) => Service === 'api');

  if (failedStep?.State !== 'exited' || failedStep.ExitCode !== INJECTED_EXIT_CODE) {
    const state = failedStep ? `${failedStep.State}, exit code ${String(failedStep.ExitCode)}` : '';
    problems.push(`${step} did not run and fail as the control makes it (${state || 'absent'})`);
  }
  if (upExitCode === 0) {
    problems.push(`${step} failed, and \`docker compose up\` still ended with 0`);
  }
  if (api !== undefined && api.State !== NEVER_STARTED) {
    problems.push(`${step} failed, and the API started anyway (${api.State})`);
  }
  return problems;
}

/** `docker compose ps --format json` prints one object per line, or an array in older versions. */
export function parseComposePs(output) {
  const text = output.trim();
  if (text === '') return [];
  if (text.startsWith('[')) return JSON.parse(text);
  return text.split('\n').map((line) => JSON.parse(line));
}

/** Runs `docker compose` from the root and returns how it ended, also when it fails. */
async function compose(files, ...args) {
  const fileArgs = files.flatMap((file) => ['--file', file]);
  try {
    const { stdout } = await promisify(execFile)('docker', ['compose', ...fileArgs, ...args], {
      cwd: ROOT,
      timeout: 300_000,
    });
    return { code: 0, stdout };
  } catch (error) {
    return { code: typeof error.code === 'number' ? error.code : -1, stdout: error.stdout ?? '' };
  }
}

/**
 * The Compose file that makes a step fail. It replaces its entrypoint, and not only its command, which
 * some images pass to a program of theirs, and it only needs `sh`: not every image has Node.
 */
export function failingStep(step) {
  const exit = `exit ${String(INJECTED_EXIT_CODE)}`;
  return `services:\n  ${step}:\n    entrypoint: ['sh', '-c', '${exit}']\n    command: []\n`;
}

async function control(step, folder) {
  const override = join(folder, `${step}-fails.yaml`);
  await writeFile(override, failingStep(step));
  const files = ['compose.yaml', override];
  try {
    const up = await compose(files, 'up', '--detach', '--wait', 'api');
    const ps = await compose(files, 'ps', '--all', '--format', 'json');
    return judgeSetupFailure({ step, upExitCode: up.code, containers: parseComposePs(ps.stdout) });
  } finally {
    await compose(files, 'down', '--volumes', '--remove-orphans');
  }
}

async function main() {
  const running = await compose([], 'ps', '--all', '--quiet');
  if (running.code !== 0 || running.stdout.trim() !== '') {
    console.error(
      'The Compose project has containers, or Docker does not answer. This check removes what it ' +
        'starts, volumes included, so stop the project first: docker compose down -v',
    );
    process.exitCode = 1;
    return;
  }

  const folder = await mkdtemp(join(tmpdir(), 'cocotta-setup-failure-'));
  const failures = [];
  try {
    for (const step of SETUP_STEPS) {
      const problems = await control(step, folder);
      failures.push(...problems);
      console.log(`${step} fails: ${problems.length === 0 ? 'the API stays down' : 'NOT SAFE'}`);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }

  if (failures.length > 0) {
    console.error('\nA failed setup step does not keep the API down (compose.yaml, ADR-0004):');
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
