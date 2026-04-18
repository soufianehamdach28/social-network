import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { GroupsService } from './groups.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { CreateGroupPostDto } from './dto/create-group-post.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { RespondEventDto } from './dto/respond-event.dto';

@Controller()
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  // ─── GROUPS CRUD ──────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Post('groups')
  create(@CurrentUser() user: any, @Body() dto: CreateGroupDto) {
    return this.groupsService.create(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('groups')
  findAll() {
    return this.groupsService.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get('groups/:id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.findOne(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('groups/:id')
  update(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: UpdateGroupDto) {
    return this.groupsService.update(id, user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('groups/:id')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.remove(id, user.id);
  }

  // ─── MEMBERSHIP ───────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Post('groups/:id/join')
  join(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.join(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('groups/:id/leave')
  leave(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.leave(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('groups/:id/members')
  getMembers(@Param('id') id: string) {
    return this.groupsService.getMembers(id);
  }

  // ─── GROUP POSTS ──────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Get('groups/:id/posts')
  getGroupPosts(@Param('id') id: string) {
    return this.groupsService.getGroupPosts(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('groups/:id/posts')
  createGroupPost(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: CreateGroupPostDto) {
    return this.groupsService.createGroupPost(id, user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('group-posts/:id')
  deleteGroupPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.deleteGroupPost(id, user.id);
  }

  // ─── EVENTS ───────────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Post('groups/:id/events')
  createEvent(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: CreateEventDto) {
    return this.groupsService.createEvent(id, user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('groups/:id/events')
  getEvents(@Param('id') id: string) {
    return this.groupsService.getEvents(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('events/:id')
  getEvent(@Param('id') id: string) {
    return this.groupsService.getEvent(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('events/:id/respond')
  respond(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: RespondEventDto) {
    return this.groupsService.respondToEvent(id, user.id, dto.response);
  }
}
