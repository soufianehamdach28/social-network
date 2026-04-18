import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('conversations')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * GET /conversations — list all my conversations
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  getConversations(@CurrentUser() user: any) {
    return this.chatService.getConversations(user.id);
  }

  /**
   * POST /conversations — create a new conversation
   */
  @UseGuards(JwtAuthGuard)
  @Post()
  createConversation(@CurrentUser() user: any, @Body() dto: CreateConversationDto) {
    return this.chatService.createConversation(
      user.id,
      dto.participant_ids,
      dto.is_group || false,
      dto.title,
    );
  }

  /**
   * GET /conversations/:id/messages — paginated message history
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/messages')
  getMessages(
    @Param('id') id: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.chatService.getMessages(id, limit ? parseInt(limit) : 50, cursor);
  }

  /**
   * POST /conversations/:id/messages — send a message (REST fallback)
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/messages')
  sendMessage(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.saveMessage(id, user.id, dto.content);
  }
}
