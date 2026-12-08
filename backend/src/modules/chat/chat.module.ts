import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { E2eeController } from './e2ee.controller';
import { E2eeService } from './e2ee.service';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [ChatController, E2eeController],
  providers: [ChatService, ChatGateway, E2eeService],
  exports: [ChatService, ChatGateway, E2eeService],
})
export class ChatModule {}
