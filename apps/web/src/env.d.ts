interface ImportMetaEnv {
  /** The public address of the API. It goes inside the JavaScript, so it is never a secret. */
  readonly VITE_API_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
