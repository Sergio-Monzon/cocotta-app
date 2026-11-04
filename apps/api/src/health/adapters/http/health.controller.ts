import { healthResponseSchema, type HealthResponse } from '@cocotta/contracts';
import {
  Controller,
  Get,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';

import { GetHealth } from '../../application/use-cases/get-health.js';

@Controller('health')
export class HealthController {
  // NestJS finds `GetHealth` from the constructor type, which the compiler emits as metadata.
  constructor(private readonly getHealth: GetHealth) {}

  @Get()
  // Checks each response against the contract at run time, and answers 500 if it does not match.
  @UseInterceptors(StandardSchemaSerializerInterceptor)
  @SerializeOptions({ schema: healthResponseSchema })
  check(): HealthResponse {
    return this.getHealth.execute();
  }
}
