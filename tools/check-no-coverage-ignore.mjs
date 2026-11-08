// Fails if code under a coverage gate contains a comment that hides code from coverage (ADR-0005).
//
// The 100 % in the domain and the global 80 % mean nothing if a comment can switch off the
// measurement. So it searches the whole domain package, tests included, and the `src` folder of
// every app and package, which is what the global coverage measures.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DOMAIN = join(ROOT, 'packages/domain');
const SKIPPED_FOLDERS = new Set(['node_modules', 'coverage', 'dist']);
const IGNORE_COMMENT = /\b(?:v8|c8|istanbul)\s+ignore\b/i;

function filesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (!entry.isDirectory()) return [path];
    return SKIPPED_FOLDERS.has(entry.name) ? [] : filesIn(path);
  });
}

/** The `src` folder of each app and package. The domain is searched whole, so it is not repeated. */
function sourceFolders() {
  return ['apps', 'packages'].flatMap((group) =>
    readdirSync(join(ROOT, group), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(ROOT, group, entry.name, 'src'))
      .filter((folder) => folder !== join(DOMAIN, 'src') && existsSync(folder)),
  );
}

// `readdirSync` throws if the domain is missing, so a moved folder fails instead of passing empty.
const files = [DOMAIN, ...sourceFolders()].flatMap(filesIn);
const offenders = files.flatMap((file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((text, index) =>
      IGNORE_COMMENT.test(text) ? [`${relative(ROOT, file)}:${index + 1}: ${text.trim()}`] : [],
    ),
);

if (offenders.length > 0) {
  console.error('Coverage-ignore comments are forbidden in code under a coverage gate (ADR-0005):');
  for (const offender of offenders) console.error(`  ${offender}`);
  process.exitCode = 1;
} else {
  console.log(`No coverage-ignore comments in ${files.length} files under a coverage gate.`);
}
