import { Controller, Post, Delete, Get, Param, UseGuards } from '@nestjs/common';
import { BlockedUsersService } from './blocked-users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('users')
export class BlockedUsersController {
  constructor(private readonly blockedUsersService: BlockedUsersService) {}

  /**
   * GET /users/me/blocked — list all users I've blocked
   */
  @UseGuards(JwtAuthGuard)
  @Get('me/blocked')
  getBlockedUsers(@CurrentUser() user: any) {
    return this.blockedUsersService.getBlockedUsers(user.id);
  }

  /**
   * POST /users/:id/block — block a user
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/block')
  block(@Param('id') targetId: string, @CurrentUser() user: any) {
    return this.blockedUsersService.blockUser(user.id, targetId);
  }

  /**
   * DELETE /users/:id/block — unblock a user
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id/block')
  unblock(@Param('id') targetId: string, @CurrentUser() user: any) {
    return this.blockedUsersService.unblockUser(user.id, targetId);
  }
}
