import {
  recipeListResponseSchema,
  recipeRequestSchema,
  recipeResponseSchema,
  type RecipeListResponse,
  type RecipeRequest,
  type RecipeResponse,
} from '@cocotta/contracts';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
} from '@nestjs/swagger';

import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { CreateRecipe } from '../../application/use-cases/create-recipe.js';
import { DeleteRecipe } from '../../application/use-cases/delete-recipe.js';
import { GetMyRecipe } from '../../application/use-cases/get-my-recipe.js';
import { ListMyRecipes } from '../../application/use-cases/list-my-recipes.js';
import { ReplaceRecipe } from '../../application/use-cases/replace-recipe.js';

const INVALID = {
  description:
    'The body is not the one of the contract (REQUEST_BODY_INVALID), or the recipe breaks a rule ' +
    'of the domain (RECIPE_INVALID): the web checks the same rules first, each one in its field.',
  schema: API_ERROR,
};
const NOT_FOUND = {
  description:
    'The account has no such recipe (RECIPE_NOT_FOUND). One of someone else answers the same, so ' +
    'nobody learns that it exists.',
  schema: API_ERROR,
};

/** The private recipes of the session (UXP-1, ADR-0015). The account never comes in the request. */
@Controller('recipes')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: recipeResponseSchema })
export class RecipesController {
  constructor(
    private readonly createRecipe: CreateRecipe,
    private readonly replaceRecipe: ReplaceRecipe,
    private readonly getMyRecipe: GetMyRecipe,
    private readonly listMyRecipes: ListMyRecipes,
    private readonly deleteRecipe: DeleteRecipe,
  ) {}

  @Get()
  @SerializeOptions({ schema: recipeListResponseSchema })
  @ApiOkResponse({
    description: 'Every recipe of the account, the last one saved first.',
    standardSchema: recipeListResponseSchema,
  })
  async list(@CurrentAccount() account: SignedInAccount): Promise<RecipeListResponse> {
    return { recipes: await this.listMyRecipes.execute(account) };
  }

  @Post()
  @ApiCreatedResponse({
    description:
      'The recipe as it was stored, private, with the allergens that its ingredients declare and ' +
      'those that the author adds. It only needs a title and an ingredient.',
    standardSchema: recipeResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  create(
    @CurrentAccount() account: SignedInAccount,
    @ContractBody(recipeRequestSchema) recipe: RecipeRequest,
  ): Promise<RecipeResponse> {
    return this.createRecipe.execute(account, recipe);
  }

  @Get(':id')
  @ApiOkResponse({
    description: 'A recipe of the account, with the allergens that the list gives today.',
    standardSchema: recipeResponseSchema,
  })
  @ApiNotFoundResponse(NOT_FOUND)
  read(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
  ): Promise<RecipeResponse> {
    return this.getMyRecipe.execute(account, id);
  }

  @Put(':id')
  @ApiOkResponse({
    description:
      'The recipe after replacing it whole: what the body leaves empty is empty now. If two ' +
      'versions arrive at once, the last one stays, never a mix of both.',
    standardSchema: recipeResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  @ApiNotFoundResponse(NOT_FOUND)
  replace(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractBody(recipeRequestSchema) recipe: RecipeRequest,
  ): Promise<RecipeResponse> {
    return this.replaceRecipe.execute(account, id, recipe);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The recipe is deleted for good. There is no bin.' })
  @ApiNotFoundResponse(NOT_FOUND)
  async remove(@CurrentAccount() account: SignedInAccount, @Param('id') id: string): Promise<void> {
    await this.deleteRecipe.execute(account, id);
  }
}
