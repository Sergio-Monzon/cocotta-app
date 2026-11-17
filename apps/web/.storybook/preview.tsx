import '@cocotta/tokens/tokens.css';
import '../src/shared/styles/fonts.css';
import '../src/shared/styles/base.css';

import type { Decorator, Preview } from '@storybook/react-vite';

import { AppIntlProvider } from '../src/shared/i18n/app-intl-provider';

/** The four themes of G1, as the attributes that `public/theme.js` sets on the page. */
const THEMES = {
  light: { theme: 'light', contrast: 'normal' },
  dark: { theme: 'dark', contrast: 'normal' },
  'light-more': { theme: 'light', contrast: 'more' },
  'dark-more': { theme: 'dark', contrast: 'more' },
} as const;

type ThemeName = keyof typeof THEMES;

function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && Object.hasOwn(THEMES, value);
}

/**
 * Sets the theme on the root of the page, as `public/theme.js` does, but from the toolbar instead of
 * the system, so that each theme can be chosen and checked. The tokens read these attributes. It
 * runs before the story renders, so the story never paints in another theme.
 */
const withTheme: Decorator = (Story, { globals }) => {
  const { theme, contrast } = THEMES[isThemeName(globals.theme) ? globals.theme : 'light'];
  const root = document.documentElement;
  root.lang = 'es';
  root.dataset.theme = theme;
  root.dataset.contrast = contrast;
  root.dataset.motion = globals.motion === 'reduce' ? 'reduce' : 'full';
  return <Story />;
};

/** Every text comes from the app's catalog, through the app's provider. */
const withCatalog: Decorator = (Story) => (
  <AppIntlProvider>
    <Story />
  </AppIntlProvider>
);

const preview: Preview = {
  decorators: [withCatalog, withTheme],
  globalTypes: {
    theme: {
      description: 'G1 theme',
      toolbar: {
        title: 'Theme',
        icon: 'contrast',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
          { value: 'light-more', title: 'Light 7:1' },
          { value: 'dark-more', title: 'Dark 7:1' },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      description: 'Reduced motion',
      toolbar: {
        title: 'Motion',
        icon: 'transfer',
        items: [
          { value: 'full', title: 'Full motion' },
          { value: 'reduce', title: 'Reduced motion' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light', motion: 'full' },
  parameters: { layout: 'padded' },
};

export default preview;
