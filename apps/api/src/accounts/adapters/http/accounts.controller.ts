import {
  signUpRequestSchema,
  signUpResponseSchema,
  type SignUpRequest,
  type SignUpResponse,
} from '@cocotta/contracts';
import {
  Controller,
  Post,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiGoneResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';

import { Public } from '../../../shared/auth/access.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { SignUp } from '../../application/use-cases/sign-up.js';

/**
 * The accounts of Cocotta, as a collection: `POST /accounts` creates one, with an invitation
 * (ADR-0011). The account of whoever is signed in is `/me` (`me.controller.ts`), so that no route
 * of a session ever takes the id of an account from the path.
 */
@Controller('accounts')
export class AccountsController {
  // NestJS finds `SignUp` from the constructor type, which the compiler emits as metadata.
  constructor(private readonly signUp: SignUp) {}

  // Whoever signs up has no session yet: the invitation is what lets them in (D-REGISTRO).
  @Public()
  @Post()
  @ApiCreatedResponse({
    description: 'The account was created. The web signs in next, with the email and password.',
    standardSchema: signUpResponseSchema,
  })
  @ApiBadRequestResponse({
    description:
      'The body is not the one of the contract, or a field breaks a rule of the domain: the code ' +
      'names the rule, for the web to show in its field.',
    schema: API_ERROR,
  })
  @ApiGoneResponse({
    description: 'The invitation was used, spent or expired.',
    schema: API_ERROR,
  })
  @ApiConflictResponse({
    description:
      'The alias is taken, or the email already has an account. At the third time with such an ' +
      'email, the code is spent too, and the answer says both.',
    schema: API_ERROR,
  })
  @ApiServiceUnavailableResponse({
    description:
      'Identity Platform did not answer, or this instance was already running the two sign-ups it ' +
      'takes at once (SIGNUP_BUSY). Nothing was kept, and the code was not spent.',
    schema: API_ERROR,
  })
  // Checks each response against the contract at run time, and answers 500 if it does not match.
  @UseInterceptors(StandardSchemaSerializerInterceptor)
  @SerializeOptions({ schema: signUpResponseSchema })
  create(@ContractBody(signUpRequestSchema) request: SignUpRequest): Promise<SignUpResponse> {
    return this.signUp.execute(request);
  }
}
