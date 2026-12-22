import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import formatjs from 'eslint-plugin-formatjs';
import tseslint from 'typescript-eslint';

// Layers and purity come from ADR-0004, and the web gates from ADR-0008. `tools/lint-control.mjs`
// proves that these rules fire. Limit of `@typescript-eslint/no-restricted-imports`: it only sees
// static imports, not `import()` (ADR-0004). Where `import()` matters, as for Firebase, a selector
// of `no-restricted-syntax` sees it.
//
// A later block that sets the same rule replaces its options, it does not add to them. So the
// blocks for narrower zones repeat the patterns and selectors of the wider ones, from these names.

/** Sentry only reaches the browser in the chunk that `main.tsx` loads with `import()` (ADR-0006). */
const SENTRY_ONLY_BY_IMPORT = [
  {
    group: ['@sentry/*'],
    allowTypeImports: true,
    message: 'Only shared/observability/sentry.ts loads Sentry (ADR-0006).',
  },
  {
    regex: '(^|/)sentry(\\.[jt]sx?)?$',
    allowTypeImports: true,
    message: 'Load it with import(), and only with a DSN, as main.tsx does (ADR-0006).',
  },
];

/** The one file of the web that loads Firebase, and only with `import()` (ADR-0011). */
const IDENTITY_LOADER = 'apps/web/src/shared/identity/identity-loader.ts';

const FIREBASE_MESSAGE =
  'Only shared/identity/identity-loader.ts loads Firebase, with import() (ADR-0011).';

/**
 * Firebase never reaches the entry chunk (ADR-0011): no file of the web imports it statically, not
 * even its loader, whose importers would then carry it. Types leave nothing in the bundle.
 */
const FIREBASE_ONLY_BY_IMPORT = {
  group: ['firebase', 'firebase/*', '@firebase/*'],
  allowTypeImports: true,
  message: FIREBASE_MESSAGE,
};

/** And only its loader loads it with `import()`, also from a template with no placeholders. */
const FIREBASE_IMPORT_ONLY_IN_LOADER = {
  selector:
    'ImportExpression:matches([source.value=/^@?firebase(\\/|$)/], [source.quasis.0.value.raw=/^@?firebase(\\/|$)/])',
  message: FIREBASE_MESSAGE,
};

/**
 * The code of a `CodedError` reaches Sentry, so no value may be inside it (ADR-0006). It comes from
 * the frozen `CODES` of its app, as a member named in the code: one place writes each code, and the
 * compiler checks it there (ADR-0008).
 */
const CODE_FROM_CODES = {
  selector:
    "NewExpression[callee.name=/^(CodedError|RetryLaterError)$/]:not([arguments.0.type='MemberExpression'][arguments.0.computed=false][arguments.0.object.type='Identifier'][arguments.0.object.name='CODES'])",
  message:
    'Take the code of a CodedError or a RetryLaterError from CODES, as in new CodedError(CODES.RECIPE_NOT_FOUND) (ADR-0008).',
};

/** An atom shows what it receives by props, and its feature's container asks for it (ADR-0004). */
const ATOM_MESSAGE = 'An atom asks for no data: the container of its feature passes it (ADR-0004).';

/** Other workspace packages, apps and adapters, by name or by relative path. */
const OUTSIDE_THE_DOMAIN = {
  group: [
    '@cocotta/*',
    '**/apps',
    '**/apps/**',
    '**/packages',
    '**/packages/**',
    '**/contracts',
    '**/contracts/**',
    '**/tokens',
    '**/tokens/**',
    '**/adapters',
    '**/adapters/**',
  ],
  message: 'The domain imports nothing from outside its package (ADR-0004).',
};

export default defineConfig(
  // The fixtures break the rules on purpose, and only `lint:control` reads them. The API types are
  // generated, and `client:check` compares them byte for byte. `storybook-static` is a build.
  globalIgnores([
    '**/node_modules/',
    '**/coverage/',
    '**/dist/',
    '**/storybook-static/',
    'tools/lint-fixtures/',
    'apps/web/src/shared/api/schema.d.ts',
  ]),

  js.configs.recommended,

  {
    files: ['**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },

  // A plain script that the browser runs before the first paint (`apps/web/index.html`).
  {
    files: ['apps/web/public/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { document: 'readonly', window: 'readonly' },
    },
  },

  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Named here so that a change in the preset cannot turn them off without anyone noticing.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },

  // NestJS declares the options of `NestFactory.create` and `createNestApplication` as a class,
  // `NestApplicationContextOptions`, with only optional public fields. Nest never uses `instanceof`
  // or `new` on it, so an object literal is how it is meant to be passed, and every app the API
  // creates passes one. `no-unsafe-class-instance-assignment` (in `strictTypeChecked` since
  // typescript-eslint 8.73.0) takes no options to allow a single type, so it is off for the API
  // only. Turn it back on once Nest declares those options as an interface.
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },

  // Plain settings, checked by `tsc` in each package and by running them in the root, which has no
  // tsconfig to compile. They are outside the pure tsconfig of their package, so typed linting
  // cannot find them, and it would add nothing here.
  {
    files: ['**/vitest.config.ts', '**/vite.config.ts'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // The whole domain package: no imports from other layers, nothing that reads the clock or chance.
  {
    files: ['packages/domain/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [OUTSIDE_THE_DOMAIN] }],
      'no-restricted-properties': [
        'error',
        {
          object: 'Date',
          property: 'now',
          message: 'The instant comes in as an argument (ADR-0004).',
        },
        {
          object: 'Math',
          property: 'random',
          message: 'Randomness makes a rule impossible to test exactly (ADR-0004).',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'The instant comes in as an argument (ADR-0004).',
        },
        {
          // `Date()` without `new` also reads the clock, and returns it as text.
          selector: "CallExpression[callee.name='Date']",
          message: 'The instant comes in as an argument (ADR-0004).',
        },
      ],
    },
  },

  // Domain code, unlike its tests, has no dependencies, so any bare specifier is outside.
  {
    files: ['packages/domain/src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            OUTSIDE_THE_DOMAIN,
            {
              regex: '^[^.]',
              message: 'The domain has no dependencies: only relative imports (ADR-0004).',
            },
            {
              // Three levels up from `src/<rule>/` already leaves the package.
              regex: '^(\\.\\./){3,}',
              message: 'The domain imports nothing from outside its package (ADR-0004).',
            },
          ],
        },
      ],
    },
  },

  // Sentry only reaches the browser in the chunk of `shared/observability/sentry.ts`, which `main.tsx`
  // loads with `import()` when the build has a DSN (ADR-0006). A static import anywhere else would
  // put it in everyone's bundle. The rule does not see `import()`, and here that is the point.
  // Firebase, the same, from its loader (ADR-0011).
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [...SENTRY_ONLY_BY_IMPORT, FIREBASE_ONLY_BY_IMPORT] },
      ],
    },
  },
  {
    files: ['apps/web/src/shared/observability/sentry.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [FIREBASE_ONLY_BY_IMPORT] },
      ],
    },
  },

  // Our own errors carry a fixed code from `shared/errors/codes.ts` (ADR-0006, ADR-0008). A variable,
  // a template, a sum or a computed member could carry an id, an alias or an allergen to Sentry, and
  // a literal would write the code a second time.
  {
    files: ['apps/api/src/**/*.ts', 'apps/web/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', CODE_FROM_CODES],
    },
  },

  // In the web, only the loader of Firebase may load it with `import()` (ADR-0011). The loader keeps
  // the rule of `CodedError` from the block above.
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: [IDENTITY_LOADER],
    rules: {
      'no-restricted-syntax': ['error', CODE_FROM_CODES, FIREBASE_IMPORT_ONLY_IN_LOADER],
    },
  },

  // Every text that a person sees comes from the ICU catalog (ADR-0008): in the children of an
  // element, and in the props that are read or heard. The plugin already checks `aria-label` and the
  // other `aria-*` texts, `title` and `placeholder` of HTML elements, and `alt` of `<img>`.
  {
    files: ['apps/web/src/**/*.tsx'],
    plugins: { formatjs },
    rules: {
      'formatjs/no-literal-string-in-jsx': [
        'error',
        { props: { include: [['*', '{alt,label,placeholder,title}']] } },
      ],
    },
  },

  // An atom never asks for data (ADR-0004): no API client, no contract, no feature, no `fetch`.
  {
    files: ['apps/web/src/shared/ui/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            ...SENTRY_ONLY_BY_IMPORT,
            FIREBASE_ONLY_BY_IMPORT,
            {
              // `shared/api` and `features` by any relative path, also for their types.
              group: [
                '**/api',
                '**/api/**',
                '**/features',
                '**/features/**',
                '@cocotta/contracts',
                '@cocotta/contracts/**',
                'openapi-fetch',
                'openapi-fetch/**',
              ],
              message: ATOM_MESSAGE,
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', { name: 'fetch', message: ATOM_MESSAGE }],
      'no-restricted-properties': ['error', { property: 'fetch', message: ATOM_MESSAGE }],
      'no-restricted-syntax': [
        'error',
        CODE_FROM_CODES,
        FIREBASE_IMPORT_ONLY_IN_LOADER,
        {
          // A client passed by props is still a client: the methods of `openapi-fetch`.
          selector:
            'MemberExpression[property.name=/^(GET|PUT|POST|DELETE|OPTIONS|HEAD|PATCH|TRACE)$/]',
          message: ATOM_MESSAGE,
        },
      ],
    },
  },

  // A NestJS module is an empty class: all it says is in its decorator.
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },

  // Use cases and ports: the application layer knows neither the framework, nor its adapters, nor
  // the shape of the HTTP contract.
  {
    files: ['apps/api/src/*/application/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', 'kysely', 'kysely/*', 'pg', 'pg/*'],
              message:
                'The application layer does not depend on NestJS or the database (ADR-0004).',
            },
            {
              group: ['**/shared/database', '**/shared/database/**'],
              message: 'The application layer reaches the database through a port (ADR-0004).',
            },
            {
              group: ['**/adapters', '**/adapters/**'],
              message: 'Nothing in the application layer knows its adapters (ADR-0004).',
            },
            {
              group: ['@sentry/*', '**/shared/observability', '**/shared/observability/**'],
              message:
                'A use case throws, and the global filter reports what ends in a 5xx (ADR-0006).',
            },
            {
              group: [
                '@cocotta/contracts',
                '@cocotta/contracts/*',
                '**/contracts',
                '**/contracts/**',
              ],
              message: 'The HTTP adapter translates to the contract, not the use case (ADR-0004).',
            },
          ],
        },
      ],
    },
  },
);
