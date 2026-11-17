import type { StorybookConfig } from '@storybook/react-vite';

// Storybook for the components of `src/shared/ui` (ADR-0009). Each story renders a component with
// the tokens, the fonts and the catalog of the app, in the theme chosen in the toolbar.
const config: StorybookConfig = {
  framework: {
    name: '@storybook/react-vite',
    // Its own Vite configuration: the app's one needs a build address and the compiled surface
    // colors, and adds the service worker, none of which a story needs.
    options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } },
  },
  stories: ['../src/**/*.stories.tsx', './*.stories.tsx'],
  core: {
    // Nothing leaves this machine: no telemetry, no crash reports and no check for new versions.
    disableTelemetry: true,
    enableCrashReports: false,
    disableWhatsNewNotifications: true,
    disableProjectJson: true,
  },
  // The canvas takes its background from the theme, as the page does, so the backgrounds tool would
  // only hide it. The onboarding guides are for a new project.
  features: {
    backgrounds: false,
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false,
  },
  // No docs pages, so no prop tables to read from the components.
  typescript: { reactDocgen: false },
};

export default config;
