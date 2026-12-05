import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SearchService } from './search.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * GET /search/suggest?q=... — fast ranked typeahead suggestions (users, communities, hashtags)
   */
  @UseGuards(JwtAuthGuard)
  @Get('suggest')
  suggest(@CurrentUser() user: JwtUser, @Query('q') q?: string) {
    return this.searchService.suggest(q || '', user.id);
  }

  /**
   * GET /search?q=...&type=all|users|posts|groups|events|hashtags — full multi-signal ranked search
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  search(
    @CurrentUser() user: JwtUser,
    @Query('q') q: string,
    @Query('type') type?: string,
  ) {
    return this.searchService.search(q, type, user.id);
  }
}
