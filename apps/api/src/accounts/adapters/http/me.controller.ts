import {
  meResponseSchema,
  updateMeRequestSchema,
  type MeResponse,
  type UpdateMeRequest,
} from '@cocotta/contracts';
import {
  Controller,
  Get,
  Patch,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse } from '@nestjs/swagger';

import { AllowUnverifiedEmail } from '../../../shared/auth/access.js';
import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { GetMyAccount } from '../../application/use-cases/get-my-account.js';
import { UpdateMyAccount } from '../../application/use-cases/update-my-account.js';

/**
 * The account of whoever is signed in (ADR-0011). Every route takes the account from the session,
 * with `@CurrentAccount()`, and never from the path or the body, so no request can read or change
 * another account: there is no id to change.
 */
@Controller('me')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: meResponseSchema })
export class MeController {
  // NestJS finds the use cases from the constructor types, which the compiler emits as metadata.
  constructor(
    private readonly getMyAccount: GetMyAccount,
    private readonly updateMyAccount: UpdateMyAccount,
  ) {}

  // The one route that an unverified email may call: it tells the web to show c7 (D-PASSWORD).
  @AllowUnverifiedEmail()
  @Get()
  @ApiOkResponse({
    description:
      'The account of the session, as the web needs it for its routes and for Perfil › Ajustes.',
    standardSchema: meResponseSchema,
  })
  read(@CurrentAccount() account: SignedInAccount): Promise<MeResponse> {
    return this.getMyAccount.execute(account);
  }

  @Patch()
  @ApiOkResponse({
    description:
      'The account after the change. A new zone counts from the next local day, so it waits as ' +
      '`pendingTimeZone` until then. A body with no field changes nothing.',
    standardSchema: meResponseSchema,
  })
  @ApiBadRequestResponse({
    description:
      'The body is not the one of the contract, or the zone is not an IANA zone ' +
      '(TIME_ZONE_INVALID).',
    schema: API_ERROR,
  })
  update(
    @CurrentAccount() account: SignedInAccount,
    @ContractBody(updateMeRequestSchema) changes: UpdateMeRequest,
  ): Promise<MeResponse> {
    return this.updateMyAccount.execute(account, changes);
  }
}
