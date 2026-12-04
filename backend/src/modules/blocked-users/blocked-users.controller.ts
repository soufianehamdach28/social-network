import { Controller, Post, Delete, Get, Param, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { BlockedUsersService } from './blocked-users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

@Controller('users')
export class BlockedUsersController {
  constructor(private readonly blockedUsersService: BlockedUsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me/blocked')
  getBlockedUsers(@CurrentUser() user: JwtUser) {
    return this.blockedUsersService.getBlockedUsers(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/block')
  block(@Param('id', ParseUUIDPipe) targetId: string, @CurrentUser() user: JwtUser) {
    return this.blockedUsersService.blockUser(user.id, targetId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/block')
  unblock(@Param('id', ParseUUIDPipe) targetId: string, @CurrentUser() user: JwtUser) {
    return this.blockedUsersService.unblockUser(user.id, targetId);
  }
}
