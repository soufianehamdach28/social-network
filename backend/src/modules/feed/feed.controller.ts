import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { FeedService } from './feed.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  /**
   * GET /feed — smart personalized feed
   * Query params: ?limit=20&cursor=<post_id>
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  getFeed(
    @CurrentUser() user: any,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.feedService.getFeed(user.id, limit ? parseInt(limit) : 20, cursor);
  }

  /**
   * GET /feed/discover — trending posts from non-followed users
   * Query params: ?limit=20
   */
  @UseGuards(JwtAuthGuard)
  @Get('discover')
  getDiscover(
    @CurrentUser() user: any,
    @Query('limit') limit?: string,
  ) {
    return this.feedService.getDiscover(user.id, limit ? parseInt(limit) : 20);
  }
}
