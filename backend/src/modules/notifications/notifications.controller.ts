import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';
import { UpdateNotificationPreferencesDto } from './dto/update-preferences.dto';
import { SubscribePushDto, UnsubscribePushDto } from './dto/subscribe-push.dto';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  getAll(@CurrentUser() user: JwtUser) {
    return this.notificationsService.getAll(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: JwtUser) {
    return this.notificationsService.getUnreadCount(user.id);
  }

  // ─── NOTIFICATION PREFERENCES ─────────────────────────

  @UseGuards(JwtAuthGuard)
  @Get('preferences')
  getPreferences(@CurrentUser() user: JwtUser) {
    return this.notificationsService.getPreferences(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: JwtUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationsService.updatePreferences(user.id, dto);
  }

  // ─── WEB PUSH (VAPID) ─────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Get('push/vapid-key')
  getVapidKey() {
    return this.pushService.getPublicKey();
  }

  @UseGuards(JwtAuthGuard)
  @Get('push/status')
  async getPushStatus(@CurrentUser() user: JwtUser) {
    const count = await this.pushService.getSubscriptionCount(user.id);
    return { subscribed_devices: count };
  }

  @UseGuards(JwtAuthGuard)
  @Post('push/subscribe')
  subscribePush(@CurrentUser() user: JwtUser, @Body() dto: SubscribePushDto) {
    return this.pushService.subscribe(
      user.id,
      dto.endpoint,
      dto.keys.p256dh,
      dto.keys.auth,
      dto.user_agent,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('push/unsubscribe')
  unsubscribePush(@CurrentUser() user: JwtUser, @Body() dto: UnsubscribePushDto) {
    return this.pushService.unsubscribe(user.id, dto.endpoint);
  }

  @UseGuards(JwtAuthGuard)
  @Post('push/test')
  testPush(@CurrentUser() user: JwtUser) {
    return this.pushService.sendToUser(user.id, {
      title: 'Push notifications active',
      body: 'You will now receive instant alerts for messages, followers, and follow requests.',
      url: '/settings?tab=notifications',
      tag: 'sayplaza-test',
      icon: '/icon-192.png',
      badge: '/badge-96.png',
    });
  }

  // ─── READ / DELETE ────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Patch('read-all')
  markAllAsRead(@CurrentUser() user: JwtUser) {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/read')
  markAsRead(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.notificationsService.markAsRead(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.notificationsService.remove(id, user.id);
  }
}
