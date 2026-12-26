import {
  changeAliasRequestSchema,
  meResponseSchema,
  updateMeRequestSchema,
  type ChangeAliasRequest,
  type MeResponse,
  type UpdateMeRequest,
} from '@cocotta/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Put,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiRequestTimeoutResponse,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnprocessableEntityResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';

import {
  AllowUnverifiedEmail,
  RequireFreshSession,
  RequireRecentSignIn,
} from '../../../shared/auth/access.js';
import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { photoUpload } from '../../../shared/http/photo-body.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { ChangeAlias } from '../../application/use-cases/change-alias.js';
import { DeleteMyAccount } from '../../application/use-cases/delete-my-account.js';
import { GetMyAccount } from '../../application/use-cases/get-my-account.js';
import { SetMyPhoto } from '../../application/use-cases/set-my-photo.js';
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
    private readonly changeAliasOf: ChangeAlias,
    private readonly deleteMyAccount: DeleteMyAccount,
    private readonly setMyPhoto: SetMyPhoto,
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
      '`pendingTimeZone` until then. The choices of ACC-1 come whole, and replace those that the ' +
      'account had. An image takes the place of the one that the person had, and deletes its photo. A ' +
      'body with no field changes nothing.',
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

  // The image is the whole body, as that of a recipe (ADR-0016). To take it out, the person chooses their
  // initial or a drawing with `PATCH /me`.
  @Put('photo')
  @ApiConsumes('application/octet-stream')
  @ApiBody({ required: true, schema: { type: 'string', format: 'binary' } })
  @ApiOkResponse({
    description:
      'The account with its new photo, in place of the image that it had. Only one copy is kept, with ' +
      'no metadata, and the link to it works for an hour at most (D-PHOTOS).',
    standardSchema: meResponseSchema,
  })
  @ApiPayloadTooLargeResponse({
    description: 'The photo has more than 10 MB (PHOTO_TOO_LARGE).',
    schema: API_ERROR,
  })
  @ApiRequestTimeoutResponse({
    description: 'The photo stopped arriving (PHOTO_UPLOAD_INCOMPLETE).',
    schema: API_ERROR,
  })
  @ApiTooManyRequestsResponse({
    description:
      'The account already stored 100 photos in the last 24 hours, with those of its recipes ' +
      '(PHOTOS_DAILY_FULL, D-RATELIMIT). `Retry-After` says in how many seconds the next place frees.',
    schema: API_ERROR,
  })
  @ApiUnsupportedMediaTypeResponse({
    description:
      'The content is not a JPEG, a PNG or a WebP, whatever its type says (PHOTO_FORMAT_UNSUPPORTED).',
    schema: API_ERROR,
  })
  @ApiUnprocessableEntityResponse({
    description: 'The image is cut or broken, or too much to open (PHOTO_UNREADABLE).',
    schema: API_ERROR,
  })
  // The guard adds its own 503, when the token could not be verified.
  @ApiServiceUnavailableResponse({
    description:
      'The storage did not answer (PHOTO_STORAGE_UNAVAILABLE), or this instance was already receiving ' +
      'the photos it takes at once (PHOTO_BUSY). The image stays as it was, and trying again later can ' +
      'work.',
    schema: API_ERROR,
  })
  setPhoto(@CurrentAccount() account: SignedInAccount, @Body() body: unknown): Promise<MeResponse> {
    return this.setMyPhoto.execute(account, photoUpload(body));
  }

  // The old alias is retired for good, so the guard also asks Identity Platform whether the session
  // was revoked (D-FRESHSESSION). Its own route, so that `PATCH /me` does not pay for that request.
  @RequireFreshSession()
  @Patch('alias')
  @ApiOkResponse({
    description:
      'The account with its new alias, and the next day on which it can change again. Asking ' +
      'for the alias that the account already has changes nothing, within the 30 days too.',
    standardSchema: meResponseSchema,
  })
  @ApiBadRequestResponse({
    description:
      'The body is not the one of the contract, or the alias breaks a rule of the domain: the ' +
      'code names the rule (ADR-0013 § 2).',
    schema: API_ERROR,
  })
  @ApiConflictResponse({
    description:
      'The alias is not available: in use, retired, or confusable with either (ALIAS_UNAVAILABLE); ' +
      'or the alias changed less than 30 local days ago (ALIAS_CHANGE_TOO_SOON), and `GET /me` ' +
      'says from which day it can.',
    schema: API_ERROR,
  })
  // The guard adds its own 403, the unverified email, to this description (`withAuthorization`).
  @ApiForbiddenResponse({
    description:
      'The README account, which anyone may use, keeps its alias for good (ACCOUNT_PROTECTED, ' +
      'D-READMEALIAS). Asking for the alias that it already has is refused too.',
    schema: API_ERROR,
  })
  changeAlias(
    @CurrentAccount() account: SignedInAccount,
    @ContractBody(changeAliasRequestSchema) { alias }: ChangeAliasRequest,
  ): Promise<MeResponse> {
    return this.changeAliasOf.execute(account, alias);
  }

  // Nothing undoes it, so the guard asks Identity Platform whether the session was revoked, and for
  // a sign-in of 5 minutes ago at most: the web asks for the password just before (D-DELETERECENT,
  // D-DELETEAPI). No body, and none in the answer: the interceptor lets `undefined` through.
  @RequireRecentSignIn()
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'The account is deleted, with its user in Identity Platform, which ends every session of ' +
      'it. Its alias stays retired for good (ADR-0013).',
  })
  // The guard adds its own 403s, the unverified email and the sign-in that is not recent.
  @ApiForbiddenResponse({
    description:
      'The README account, which anyone may use, is never deleted (ACCOUNT_PROTECTED, D-DELETE).',
    schema: API_ERROR,
  })
  // The guard adds its own 503, when the token could not be verified.
  @ApiServiceUnavailableResponse({
    description:
      'Identity Platform did not answer when asked to delete the user, so nothing was deleted ' +
      '(IDENTITY_PROVIDER_UNAVAILABLE), or this instance was already running the two deletions it ' +
      'takes at once (ACCOUNT_DELETION_BUSY). Trying again later can work.',
    schema: API_ERROR,
  })
  async remove(@CurrentAccount() account: SignedInAccount): Promise<void> {
    await this.deleteMyAccount.execute(account);
  }
}
