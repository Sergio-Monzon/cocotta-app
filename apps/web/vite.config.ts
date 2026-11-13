import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import messages from './src/shared/i18n/es-ES.json' with { type: 'json' };
import { readSentryConfig } from './src/shared/observability/sentry-config';

const require = createRequire(import.meta.url);

/** The address of the API that `pnpm dev:web` uses, the one where Compose publishes it. */
const LOCAL_API_URL = 'http://127.0.0.1:3000';

const FONT_LICENSES = {
  'figtree-OFL.txt': '@fontsource-variable/figtree/LICENSE',
  'fraunces-OFL.txt': '@fontsource-variable/fraunces/LICENSE',
};

function readSurfaceColors(): { light: string; dark: string } {
  // Compiled by `pnpm tokens:build`, like the stylesheet. `pnpm dev:web` and `pnpm build:web` do it.
  const path = require.resolve('@cocotta/tokens/surface-colors.json');
  return JSON.parse(readFileSync(path, 'utf8')) as { light: string; dark: string };
}

/** Fills in the values of `index.html` that come from the catalog and the tokens. */
function fillIndexHtml(values: Record<string, string>): Plugin {
  return {
    name: 'cocotta:fill-index-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/%(\w+)%/g, (found, name: string) => values[name] ?? found),
    },
  };
}

/** The Open Font License asks that its text travels with the fonts. */
function copyFontLicenses(): Plugin {
  return {
    name: 'cocotta:copy-font-licenses',
    apply: 'build',
    generateBundle() {
      for (const [fileName, specifier] of Object.entries(FONT_LICENSES)) {
        this.emitFile({
          type: 'asset',
          fileName: `licenses/${fileName}`,
          source: readFileSync(require.resolve(specifier)),
        });
      }
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiBaseUrl = env.VITE_API_BASE_URL;
  // A build without it would quietly ship a site that calls the machine of each visitor.
  if (command === 'build' && apiBaseUrl === undefined) {
    throw new Error('VITE_API_BASE_URL is required to build the web, as in http://127.0.0.1:3000.');
  }
  // Throws on a DSN without the rest, or on a value that cannot be right (ADR-0006).
  const sentry = readSentryConfig(env);

  const surface = readSurfaceColors();
  const name = messages['app.name'];

  return {
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl ?? LOCAL_API_URL),
      // Empty without a DSN, also for one made of spaces, so the build leaves Sentry out.
      'import.meta.env.VITE_SENTRY_DSN': JSON.stringify(sentry?.dsn ?? ''),
    },
    resolve: {
      // Workspace packages resolve to their source, because Vite compiles it anyway (ADR-0005).
      conditions: ['@cocotta/source', ...defaultClientConditions],
    },
    server: { port: 5173, strictPort: true },
    plugins: [
      react(),
      fillIndexHtml({ APP_NAME: name, SURFACE_LIGHT: surface.light, SURFACE_DARK: surface.dark }),
      copyFontLicenses(),
      VitePWA({
        registerType: 'autoUpdate',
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
          // Only the app shell, so the page opens with no network. There is no `runtimeCaching` on
          // purpose: the API is on another origin, no route matches it, and its answers go straight
          // to the network. With no network, the page shows its failure state, never an old answer.
          globPatterns: ['**/*.{js,css,html,woff2}'],
          // The license texts open as they are. Any other address gets the app shell.
          navigateFallbackDenylist: [/^\/licenses\//],
        },
      }),
    ],
  };
});
