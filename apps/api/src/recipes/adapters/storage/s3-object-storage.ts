import { AwsClient } from 'aws4fetch';

import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { ObjectStorage } from '../../application/ports/object-storage.js';
import type { PhotoStorageSettings } from './photo-storage-settings.js';

const MINUTE = 60 * 1000;

/** D-PHOTOS. */
const LINK_SECONDS = 60 * 60;

/**
 * Every link made in the same quarter of an hour is the same one, so that the browser finds the
 * photo in its cache instead of asking for it again each time that the page opens. Each link
 * therefore works for at least 45 minutes, and for an hour at most.
 */
const LINK_STEP = 15 * MINUTE;

/** A storage that does not answer must not hold the request for ever. */
const DEADLINE = 20 * 1000;

/** The port on any storage that speaks S3: R2 in the demo, and Silo in Compose and in CI (ADR-0016). */
export class S3ObjectStorage implements ObjectStorage {
  private readonly client: AwsClient;

  constructor(
    private readonly settings: PhotoStorageSettings,
    private readonly clock: Clock,
    /** Leaves a trace of a failure: what the storage answered, and nothing that names a file. */
    private readonly onFailure: (trace: string) => void,
  ) {
    this.client = new AwsClient({
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretKey,
      region: settings.region,
      service: 's3',
      // Two more tries after a 5xx, half a second apart at most. The library tries ten times.
      retries: 2,
    });
  }

  async put(name: string, content: Buffer): Promise<void> {
    await this.send(name, {
      method: 'PUT',
      body: new Uint8Array(content),
      headers: {
        'content-type': 'image/webp',
        // Only for the browser of whoever sees it. A name never gets another content.
        'cache-control': 'private, max-age=3600, immutable',
      },
    });
  }

  async delete(name: string): Promise<void> {
    await this.send(name, { method: 'DELETE' });
  }

  async signedUrl(name: string): Promise<string> {
    const url = new URL(`${this.settings.publicEndpoint}/${this.settings.bucket}/${name}`);
    url.searchParams.set('X-Amz-Expires', String(LINK_SECONDS));
    const step = new Date(Math.floor(this.clock.now().getTime() / LINK_STEP) * LINK_STEP);
    const signed = await this.client.sign(url, {
      // As S3 writes an instant: 20261218T103000Z.
      aws: { signQuery: true, datetime: step.toISOString().replace(/[:-]|\.\d{3}/g, '') },
    });
    return signed.url;
  }

  /** The error is dropped, because it can carry the address and the signature of the request. */
  private async send(name: string, request: RequestInit & { method: string }): Promise<void> {
    const { endpoint, bucket } = this.settings;
    const answer = await this.client
      .fetch(`${endpoint}/${bucket}/${name}`, {
        ...request,
        signal: AbortSignal.timeout(DEADLINE),
        // A storage never sends a photo elsewhere, and what it answers there would not be its answer.
        redirect: 'manual',
      })
      .catch(() => undefined);
    if (answer?.ok === true) return;
    this.onFailure(
      answer === undefined
        ? `The photo storage did not answer a ${request.method}.`
        : `The photo storage answered ${String(answer.status)} to a ${request.method}.`,
    );
    throw new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE);
  }
}
