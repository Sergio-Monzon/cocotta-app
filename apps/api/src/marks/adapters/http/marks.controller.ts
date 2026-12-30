import {
  markResponseSchema,
  todaysMarkResponseSchema,
  type MarkResponse,
  type TodaysMarkResponse,
} from '@cocotta/contracts';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { MarkRecipe } from '../../application/use-cases/mark-recipe.js';
import { ReadTodaysMark } from '../../application/use-cases/read-todays-mark.js';
import { WithdrawMark } from '../../application/use-cases/withdraw-mark.js';

/** The marks of the session (COM-3, ADR-0021). Nobody else can read them, and none comes with a name. */
@Controller('recipes/:id/marks')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: markResponseSchema })
export class MarksController {
  constructor(
    private readonly readTodaysMark: ReadTodaysMark,
    private readonly markRecipe: MarkRecipe,
    private readonly withdrawMark: WithdrawMark,
  ) {}

  @Get()
  @SerializeOptions({ schema: todaysMarkResponseSchema })
  @ApiOkResponse({
    description:
      'The day of the mark that the account made today, or null. It says nothing about the recipe: one ' +
      'that its author has made private since still has the mark, so that it can be withdrawn.',
    standardSchema: todaysMarkResponseSchema,
  })
  read(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
  ): Promise<TodaysMarkResponse> {
    return this.readTodaysMark.execute(account, id);
  }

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

  @Delete(':day')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'The account has no mark of that day on this recipe any more, also if it never had one. It works ' +
      'on a recipe that is no longer there to be seen.',
  })
  @ApiConflictResponse({
    description:
      'That day ended more than 30 minutes ago, in the time zone of the account (MARK_DAY_OVER).',
    schema: API_ERROR,
  })
  withdraw(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @Param('day') day: string,
  ): Promise<void> {
    return this.withdrawMark.execute(account, id, day);
  }
}
