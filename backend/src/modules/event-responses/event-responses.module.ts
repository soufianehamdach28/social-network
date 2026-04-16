import { Module } from '@nestjs/common';
import { EventResponsesController } from './event-responses.controller';
import { EventResponsesService } from './event-responses.service';

@Module({
  controllers: [EventResponsesController],
  providers: [EventResponsesService]
})
export class EventResponsesModule {}
