// Written into the code when the web is built (`src/app/build-defines.ts`). All of them go inside
// the public JavaScript, so none is ever a secret.
interface ImportMetaEnv {
  /** The public address of the API. */
  readonly VITE_API_BASE_URL: string;
  /** The web key of the Firebase project. It only names the project (ADR-0011). */
  readonly VITE_FIREBASE_API_KEY: string;
  /** The Firebase project whose accounts the web signs in to. */
  readonly VITE_FIREBASE_PROJECT_ID: string;
  /** `host:port` of the Auth emulator in local and in the CI, and empty anywhere else. */
  readonly VITE_FIREBASE_AUTH_EMULATOR_HOST: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
