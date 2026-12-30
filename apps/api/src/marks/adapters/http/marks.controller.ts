import { markResponseSchema, type MarkResponse } from '@cocotta/contracts';
import {
  Controller,
  Param,
  Post,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { MarkRecipe } from '../../application/use-cases/mark-recipe.js';

/** The marks of the session (COM-3, ADR-0021). Nobody else can read them, and none comes with a name. */
@Controller('recipes/:id/marks')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: markResponseSchema })
export class MarksController {
  constructor(private readonly markRecipe: MarkRecipe) {}

  @Post()
  @ApiCreatedResponse({
    description:
      'The mark of today, in the time zone of the account, how the web celebrates it and the level ' +
      'that it reaches, if any.',
    standardSchema: markResponseSchema,
  })
  @ApiNotFoundResponse({
    description:
      'The recipe is neither public nor of the account (RECIPE_NOT_FOUND), or it does not exist, ' +
      'which answers the same.',
    schema: API_ERROR,
  })
  @ApiConflictResponse({
    description: 'The account already marked this recipe today (RECIPE_ALREADY_MARKED).',
    schema: API_ERROR,
  })
  @ApiTooManyRequestsResponse({
    description:
      'The account already made its 15 marks of the day, also counting the withdrawn ones ' +
      '(MARKS_DAILY_FULL). Its next day starts at midnight in its time zone.',
    schema: API_ERROR,
  })
  mark(@CurrentAccount() account: SignedInAccount, @Param('id') id: string): Promise<MarkResponse> {
    return this.markRecipe.execute(account, id);
  }
}
