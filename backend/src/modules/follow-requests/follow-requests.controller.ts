import { Controller, Get, Patch, Delete, Param, UseGuards } from '@nestjs/common';
import { FollowRequestsService } from './follow-requests.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('follow-requests')
export class FollowRequestsController {
  constructor(private readonly followRequestsService: FollowRequestsService) {}

  /**
   * GET /follow-requests/incoming — pending requests sent TO me
   */
  @UseGuards(JwtAuthGuard)
  @Get('incoming')
  getIncoming(@CurrentUser() user: any) {
    return this.followRequestsService.getIncoming(user.id);
  }

  /**
   * GET /follow-requests/outgoing — pending requests sent BY me
   */
  @UseGuards(JwtAuthGuard)
  @Get('outgoing')
  getOutgoing(@CurrentUser() user: any) {
    return this.followRequestsService.getOutgoing(user.id);
  }

  /**
   * PATCH /follow-requests/:id/accept — accept a follow request
   */
  @UseGuards(JwtAuthGuard)
  @Patch(':id/accept')
  accept(@Param('id') id: string, @CurrentUser() user: any) {
    return this.followRequestsService.accept(id, user.id);
  }

  /**
   * PATCH /follow-requests/:id/decline — decline a follow request
   */
  @UseGuards(JwtAuthGuard)
  @Patch(':id/decline')
  decline(@Param('id') id: string, @CurrentUser() user: any) {
    return this.followRequestsService.decline(id, user.id);
  }

  /**
   * DELETE /follow-requests/:id — cancel an outgoing request
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  cancel(@Param('id') id: string, @CurrentUser() user: any) {
    return this.followRequestsService.cancel(id, user.id);
  }
}
