import { healthResponseSchema, type HealthResponse } from '@cocotta/contracts';
import {
  Controller,
  Get,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';

import { Public } from '../../../shared/auth/access.js';
import { GetHealth } from '../../application/use-cases/get-health.js';

@Controller('health')
export class HealthController {
  // NestJS finds `GetHealth` from the constructor type, which the compiler emits as metadata.
  constructor(private readonly getHealth: GetHealth) {}

  // Cloud Run and the web ask whether the API is up, with no session (ADR-0011).
  @Public()
  @Get()
  // Documents the response in OpenAPI from the same schema that validates it below.
  @ApiOkResponse({
    description: 'The process is up and answering.',
    standardSchema: healthResponseSchema,
  })
  // Checks each response against the contract at run time, and answers 500 if it does not match.
  @UseInterceptors(StandardSchemaSerializerInterceptor)
  @SerializeOptions({ schema: healthResponseSchema })
  check(): HealthResponse {
    return this.getHealth.execute();
  }
}
