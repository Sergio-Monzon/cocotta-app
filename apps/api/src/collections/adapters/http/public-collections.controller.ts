import {
  publicCollectionListResponseSchema,
  publicCollectionResponseSchema,
  type PublicCollectionListResponse,
  type PublicCollectionResponse,
} from '@cocotta/contracts';
import {
  Controller,
  Get,
  Header,
  Param,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse } from '@nestjs/swagger';

import { Public } from '../../../shared/auth/access.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { ReadPublicCollections } from '../../application/use-cases/read-public-collections.js';

/**
 * The public collections, which anyone reads with a session or without it (ADR-0019 § 4). No answer is
 * stored on its way: one that its owner makes private is gone in the next request.
 */
@Controller('public')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
export class PublicCollectionsController {
  constructor(private readonly collections: ReadPublicCollections) {}

  @Public()
  @Get('collections/:id')
  @Header('Cache-Control', 'no-store')
  @SerializeOptions({ schema: publicCollectionResponseSchema })
  @ApiOkResponse({
    description:
      'A public collection, with the alias of its owner and how many public recipes it has. They ' +
      'come from `GET /public/recipes?collection=`.',
    standardSchema: publicCollectionResponseSchema,
  })
  @ApiNotFoundResponse({
    description:
      'Nobody can see such a collection (COLLECTION_NOT_FOUND). A private one, a deleted one and ' +
      'one that never was answer the same.',
    schema: API_ERROR,
  })
  read(@Param('id') id: string): Promise<PublicCollectionResponse> {
    return this.collections.one(id);
  }

  @Public()
  @Get('profiles/:alias/collections')
  @Header('Cache-Control', 'no-store')
  @SerializeOptions({ schema: publicCollectionListResponseSchema })
  @ApiOkResponse({
    description:
      'The public collections of an alias that have some public recipe, the last one created first. ' +
      'An alias that never was has none.',
    standardSchema: publicCollectionListResponseSchema,
  })
  async list(@Param('alias') alias: string): Promise<PublicCollectionListResponse> {
    return { collections: await this.collections.ofAlias(alias) };
  }
}
