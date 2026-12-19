import { type DynamicModule, Logger, Module } from '@nestjs/common';

import { systemClock } from '../shared/clock/clock.js';
import type { PhotoStorageSettings } from './adapters/storage/photo-storage-settings.js';
import { S3ObjectStorage } from './adapters/storage/s3-object-storage.js';
import { OBJECT_STORAGE } from './application/ports/object-storage.js';

/**
 * The storage of the photos, for the API that runs (ADR-0016). `forRoot` is in `AppModule.forRoot`,
 * as the pool, and nothing connects until the first photo.
 */
@Module({})
export class PhotoStorageModule {
  static forRoot(settings: PhotoStorageSettings): DynamicModule {
    return {
      module: PhotoStorageModule,
      global: true,
      providers: [
        {
          provide: OBJECT_STORAGE,
          useFactory: () => {
            const logger = new Logger(S3ObjectStorage.name);
            return new S3ObjectStorage(settings, systemClock, (trace) => {
              logger.error(trace);
            });
          },
        },
      ],
      exports: [OBJECT_STORAGE],
    };
  }
}
