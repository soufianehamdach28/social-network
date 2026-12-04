import { Controller, Get, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { FeedService } from './feed.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  getFeed(
    @CurrentUser() user: JwtUser,
    @Query('limit') limit?: string,
    @Query('cursor', new ParseUUIDPipe({ optional: true })) cursor?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    return this.feedService.getFeed(user.id, parsedLimit, cursor);
  }

  @UseGuards(JwtAuthGuard)
  @Get('discover')
  getDiscover(
    @CurrentUser() user: JwtUser,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    return this.feedService.getDiscover(user.id, parsedLimit);
  }
}
