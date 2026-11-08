// The settings of Sentry, fixed when the web is built (ADR-0006). All of them are public.
interface ImportMetaEnv {
  /** Empty in a build without Sentry, which then leaves it out of the bundle. */
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  readonly VITE_SENTRY_RELEASE?: string;
  readonly VITE_SENTRY_SAMPLE_RATE?: string;
}
