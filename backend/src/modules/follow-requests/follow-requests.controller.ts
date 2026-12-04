import { Controller, Get, Patch, Delete, Param, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { FollowRequestsService } from './follow-requests.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

@Controller('follow-requests')
export class FollowRequestsController {
  constructor(private readonly followRequestsService: FollowRequestsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('incoming')
  getIncoming(@CurrentUser() user: JwtUser) {
    return this.followRequestsService.getIncoming(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('outgoing')
  getOutgoing(@CurrentUser() user: JwtUser) {
    return this.followRequestsService.getOutgoing(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/accept')
  accept(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.followRequestsService.accept(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/decline')
  decline(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.followRequestsService.decline(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.followRequestsService.cancel(id, user.id);
  }
}
