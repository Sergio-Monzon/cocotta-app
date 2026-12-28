import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// With their extension, so that Node can load them as they are: Vite plans to make its native
// config loader the default, and that loader does not guess extensions.
import { buildContentSecurityPolicy, buildDefines } from './src/app/build-defines.ts';
import { contentSecurityPolicyPlugin } from './src/app/content-security-policy.ts';
import messages from './src/shared/i18n/es-ES.json' with { type: 'json' };

const require = createRequire(import.meta.url);

/** Each license file that travels with the build, by its name in `licenses/` and its path. */
const LICENSES = {
  'figtree-OFL.txt': require.resolve('@fontsource-variable/figtree/LICENSE'),
  'fraunces-OFL.txt': require.resolve('@fontsource-variable/fraunces/LICENSE'),
  // `lucide-react` exports its `package.json` but not its `LICENSE`, which sits next to it.
  'lucide-ISC.txt': join(dirname(require.resolve('lucide-react/package.json')), 'LICENSE'),
};

function readSurfaceColors(): { light: string; dark: string } {
  // Compiled by `pnpm tokens:build`, like the stylesheet. `pnpm dev:web` and `pnpm build:web` do it.
  const path = require.resolve('@cocotta/tokens/surface-colors.json');
  return JSON.parse(readFileSync(path, 'utf8')) as { light: string; dark: string };
}

/**
 * The text scale from which G2's compact mode starts, `cook.compact-from-scale`, for
 * `public/theme.js` (ADR-0010). G1 builds it only for TypeScript, which `packages/tokens` does not
 * emit, and keeps it out of the CSS, so it is read from its source in that package. `pnpm test:e2e`
 * checks that the built page carries the same value.
 */
function readCompactFromScale(): string {
  const packageRoot = join(dirname(require.resolve('@cocotta/tokens/surface-colors.json')), '..');
  const path = join(packageRoot, 'tokens', 'component', 'product.json');
  const tokens = JSON.parse(readFileSync(path, 'utf8')) as {
    cook?: { 'compact-from-scale'?: { $value?: unknown } };
  };
  const value = tokens.cook?.['compact-from-scale']?.$value;
  // A reference or a dimension would fill in a value that the script cannot read.
  if (typeof value !== 'number' || !(value > 0)) {
    throw new Error(`cook.compact-from-scale in ${path} must be a positive number.`);
  }
  return String(value);
}

/** Fills in the values of `index.html` that come from the catalog, the tokens and the settings. */
function fillIndexHtml(values: Record<string, string>): Plugin {
  return {
    name: 'cocotta:fill-index-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/%(\w+)%/g, (found, name: string) => values[name] ?? found),
    },
  };
}

/**
 * The Open Font License of the fonts, and the ISC license of Lucide's icons, ask that their text
 * travels with every copy. The build drops the notice from Lucide's code, so the file goes instead.
 */
function copyLicenses(): Plugin {
  return {
    name: 'cocotta:copy-licenses',
    apply: 'build',
    generateBundle() {
      for (const [fileName, path] of Object.entries(LICENSES)) {
        this.emitFile({
          type: 'asset',
          fileName: `licenses/${fileName}`,
          source: readFileSync(path),
        });
      }
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Throws when the web cannot be built as it is, before anything else runs (ADR-0006, ADR-0011).
  const define = buildDefines(command, env);

  const surface = readSurfaceColors();
  const name = messages['app.name'];

  return {
    define,
    resolve: {
      // Workspace packages resolve to their source, because Vite compiles it anyway (ADR-0005).
      conditions: ['@cocotta/source', ...defaultClientConditions],
    },
    server: { port: 5173, strictPort: true },
    plugins: [
      react(),
      fillIndexHtml({
        APP_NAME: name,
        API_BASE_URL: JSON.parse(define['import.meta.env.VITE_API_BASE_URL'] ?? '""') as string,
        SURFACE_LIGHT: surface.light,
        SURFACE_DARK: surface.dark,
        COMPACT_FROM_SCALE: readCompactFromScale(),
      }),
      // Only in the build, with the origins of this build. `pnpm dev:web` gets no policy, because
      // Vite serves it with inline code for hot reloading (ADR-0014).
      command === 'build' && contentSecurityPolicyPlugin(buildContentSecurityPolicy(env)),
      copyLicenses(),
      VitePWA({
        registerType: 'autoUpdate',
        // `registerSW.js` as a file, not inline: the policy refuses every inline script (ADR-0014). And
        // deferred, so that the first paint does not wait for it (ADR-0007).
        injectRegister: 'script-defer',
        manifest: {
          name,
          short_name: name,
          // Otherwise the plugin fills it in from `package.json`, which is not a text for people.
          description: undefined,
          lang: 'es',
          start_url: '/',
          display: 'standalone',
          background_color: surface.light,
          theme_color: surface.light,
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: '/icons/icon-maskable-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // The new worker takes over at once and controls the open page. The plugin only turns
          // these on by itself with `injectRegister: 'auto'`, and the policy needs a file.
          clientsClaim: true,
          skipWaiting: true,
          // Only the app shell, so the page opens with no network. There is no `runtimeCaching` on
          // purpose: the API is on another origin, no route matches it, and its answers go straight
          // to the network. With no network, the page shows its failure state, never an old answer.
          globPatterns: ['**/*.{js,css,html,woff2}'],
          // Without the `latin-ext` fonts: the interface text is Spanish, and what could need them,
          // names and recipes, comes from the API, which never shows offline. Precaching them would
          // add about 37 KiB to every install. Online, the browser fetches them when a page shows
          // one of their characters, and keeps them a year, like every file in `/assets`.
          globIgnores: ['**/*-latin-ext-*.woff2'],
          // The license texts open as they are. Any other address gets the app shell.
          navigateFallbackDenylist: [/^\/licenses\//],
        },
      }),
    ],
  };
});
