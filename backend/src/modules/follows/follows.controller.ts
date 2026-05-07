import { Controller, Post, Delete, Get, Param, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { FollowsService } from './follows.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

@Controller('follows')
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

  /**
   * POST /follows/:id — follow a user (or send request if private)
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id')
  follow(@Param('id', ParseUUIDPipe) targetId: string, @CurrentUser() user: JwtUser) {
    return this.followsService.followUser(user.id, targetId);
  }

  /**
   * DELETE /follows/:id — unfollow a user
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  unfollow(@Param('id', ParseUUIDPipe) targetId: string, @CurrentUser() user: JwtUser) {
    return this.followsService.unfollowUser(user.id, targetId);
  }

  /**
   * GET /follows/status/:id — check follow status with a user
   */
  @UseGuards(JwtAuthGuard)
  @Get('status/:id')
  getStatus(@Param('id', ParseUUIDPipe) targetId: string, @CurrentUser() user: JwtUser) {
    return this.followsService.getFollowStatus(user.id, targetId);
  }
}
