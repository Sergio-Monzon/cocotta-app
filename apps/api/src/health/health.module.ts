import { Module } from '@nestjs/common';

import { HealthController } from './adapters/http/health.controller.js';
import { GetHealth } from './application/use-cases/get-health.js';

@Module({
  controllers: [HealthController],
  providers: [
    // The use case knows nothing about NestJS, so the factory builds it (ADR-0004). The class
    // itself is the token that identifies it. Interfaces do not exist at run time, so ports will
    // need their own tokens.
    { provide: GetHealth, useFactory: () => new GetHealth() },
  ],
})
export class HealthModule {}
