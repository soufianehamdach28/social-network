import { Controller, Get, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * GET /users — list all users
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  /**
   * GET /users/me — get current authenticated user's profile
   * Must be defined BEFORE :id route to avoid "me" being treated as a UUID
   */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@CurrentUser() user: any) {
    return this.usersService.getMe(user.id);
  }

  /**
   * PATCH /users/me — update own profile
   */
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateProfile(@CurrentUser() user: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  /**
   * DELETE /users/me — delete own account
   */
  @UseGuards(JwtAuthGuard)
  @Delete('me')
  deleteAccount(@CurrentUser() user: any) {
    return this.usersService.deleteAccount(user.id);
  }

  /**
   * GET /users/me/saved — list bookmarked posts
   */
  @UseGuards(JwtAuthGuard)
  @Get('me/saved')
  getSavedPosts(@CurrentUser() user: any) {
    return this.usersService.getMe(user.id); // placeholder — will be wired in Posts module
  }

  /**
   * GET /users/:id — view a user's public profile
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getProfile(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getProfile(id, user.id);
  }

  /**
   * GET /users/:id/posts — get a user's posts
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/posts')
  getUserPosts(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getUserPosts(id, user.id);
  }

  /**
   * GET /users/:id/followers — list a user's followers
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/followers')
  getFollowers(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getFollowers(id, user.id);
  }

  /**
   * GET /users/:id/following — list who a user follows
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/following')
  getFollowing(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getFollowing(id, user.id);
  }
}
