import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('conversations')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  /**
   * GET /conversations — list all my conversations
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  getConversations(@CurrentUser() user: JwtUser) {
    return this.chatService.getConversations(user.id);
  }

  /**
   * POST /conversations — create a new conversation
   */
  @UseGuards(JwtAuthGuard)
  @Post()
  createConversation(@CurrentUser() user: JwtUser, @Body() dto: CreateConversationDto) {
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
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
    @Query('limit') limit?: string,
    @Query('cursor', new ParseUUIDPipe({ optional: true })) cursor?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    return this.chatService.getMessages(id, user.id, parsedLimit, cursor);
  }

  /**
   * PATCH /conversations/:id/read — mark all incoming messages as seen
   */
  @UseGuards(JwtAuthGuard)
  @Patch(':id/read')
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    const result = await this.chatService.markConversationAsRead(id, user.id);
    this.chatGateway.emitConversationRead(user.id, id);
    return result;
  }

  /**
   * POST /conversations/:id/messages — send a message (REST + real-time broadcast)
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/messages')
  async sendMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
    @Body() dto: SendMessageDto,
  ) {
    const message = await this.chatService.saveMessage(id, user.id, dto.content);
    await this.chatGateway.emitNewMessage(id, message);
    return message;
  }
}
