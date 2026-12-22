import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';

// Where the photos are kept (ADR-0016), read once, before the app exists. Only the secret key is a
// secret: the rest can be repeated in a message.

type Environment = Readonly<Record<string, string | undefined>>;

export interface PhotoStorageSettings {
  /** Where the API finds the storage. */
  endpoint: string;
  /** Where the browser finds it. Only in Compose is it another one. */
  publicEndpoint: string;
  bucket: string;
  /** `auto` in R2. */
  region: string;
  accessKeyId: string;
  secretKey: string;
}

/** The rule of S3 for a bucket, without its dots, which R2 does not take. */
const BUCKET = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

function required(env: Environment, name: string): string {
  const value = env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set: the API needs to know where the photos are (ADR-0016).`);
  }
  return value;
}

/** An origin, such as `https://account.eu.r2.cloudflarestorage.com`, with no path and no slash. */
function readEndpoint(env: Environment, name: string): string {
  const value = required(env, name);
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (url === undefined || !/^https?:$/.test(url.protocol) || url.origin !== value) {
    throw new Error(
      `${name} has an invalid value, "${value}": it must be an http or https address with no path, ` +
        'as in http://minio:9000 (ADR-0016).',
    );
  }
  // The photos of real people never travel in the open.
  if (env.K_SERVICE !== undefined && url.protocol !== 'https:') {
    throw new Error(`${name} is "${value}", and in Cloud Run it must be https (ADR-0016).`);
  }
  return value;
}

/** Spaces or a line break around a secret come from copying it, and every request would fail. */
function readSecretKey(value: string | undefined): string {
  if (value === undefined || value === '' || value.trim() !== value) {
    throw new CodedError(CODES.PHOTO_STORAGE_SECRET_KEY_INVALID);
  }
  return value;
}

export function readPhotoStorageSettings(env: Environment): PhotoStorageSettings {
  const endpoint = readEndpoint(env, 'PHOTO_STORAGE_ENDPOINT');
  const bucket = required(env, 'PHOTO_STORAGE_BUCKET');
  if (!BUCKET.test(bucket)) {
    throw new Error(
      `PHOTO_STORAGE_BUCKET has an invalid value, "${bucket}": a bucket has 3 to 63 lowercase ` +
        'letters, digits and hyphens (ADR-0016).',
    );
  }
  return {
    endpoint,
    publicEndpoint:
      env.PHOTO_STORAGE_PUBLIC_ENDPOINT === undefined
        ? endpoint
        : readEndpoint(env, 'PHOTO_STORAGE_PUBLIC_ENDPOINT'),
    bucket,
    region: required(env, 'PHOTO_STORAGE_REGION'),
    accessKeyId: required(env, 'PHOTO_STORAGE_ACCESS_KEY_ID'),
    secretKey: readSecretKey(env.PHOTO_STORAGE_SECRET_KEY),
  };
}
