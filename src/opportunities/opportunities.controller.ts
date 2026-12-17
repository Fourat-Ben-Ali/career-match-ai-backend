import {
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ListOpportunitiesQuery } from './opportunities.dto';
import { OpportunitiesService } from './opportunities.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class OpportunitiesController {
  constructor(private readonly service: OpportunitiesService) {}

  @Get('opportunities')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListOpportunitiesQuery,
  ) {
    return this.service.list(user.id, query);
  }

  @Get('opportunities/:id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.get(id, user.id);
  }

  @Get('opportunities/:id/match')
  match(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.match(user.id, id);
  }

  @Get('bookmarks')
  async bookmarks(@CurrentUser() user: AuthenticatedUser) {
    return { ids: await this.service.bookmarkIds(user.id) };
  }

  @Put('bookmarks/:id')
  bookmark(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.bookmark(user.id, id);
  }

  @Delete('bookmarks/:id')
  unbookmark(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.unbookmark(user.id, id);
  }
}
