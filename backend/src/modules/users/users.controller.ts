import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, NotFoundException, ParseUUIDPipe } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * GET /users — list all users
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  findAll(@CurrentUser() user: JwtUser) {
    return this.usersService.findAll(user.id);
  }

  /**
   * GET /users/me — get current authenticated user's profile
   * Must be defined BEFORE :id route to avoid "me" being treated as a UUID
   */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@CurrentUser() user: JwtUser) {
    return this.usersService.getMe(user.id);
  }

  /**
   * PATCH /users/me — update own profile
   */
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateProfile(@CurrentUser() user: JwtUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  /**
   * POST /users/me/deactivate — temporarily disable account (reactivated automatically on next login)
   */
  @UseGuards(JwtAuthGuard)
  @Post('me/deactivate')
  deactivateAccount(@CurrentUser() user: JwtUser) {
    return this.usersService.deactivateAccount(user.id);
  }

  /**
   * DELETE /users/me — permanently delete own account
   */
  @UseGuards(JwtAuthGuard)
  @Delete('me')
  deleteAccount(@CurrentUser() user: JwtUser) {
    return this.usersService.deleteAccount(user.id);
  }

  /**
   * GET /users/me/saved — DEPRECATED
   * Saved posts are served by GET /posts/saved/me
   * This route is kept to avoid a 404 with no explanation.
   */
  @UseGuards(JwtAuthGuard)
  @Get('me/saved')
  getSavedPosts() {
    // The posts controller owns saved-post logic (PostsService.getSavedPosts).
    // Redirect clients to the canonical endpoint.
    throw new NotFoundException(
      'Use GET /posts/saved/me to retrieve your saved posts.',
    );
  }

  /**
   * GET /users/:id — view a user's public profile
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getProfile(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.usersService.getProfile(id, user.id);
  }

  /**
   * GET /users/:id/posts — get a user's posts
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/posts')
  getUserPosts(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.usersService.getUserPosts(id, user.id);
  }

  /**
   * GET /users/:id/followers — list a user's followers
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/followers')
  getFollowers(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.usersService.getFollowers(id, user.id);
  }

  /**
   * GET /users/:id/following — list who a user follows
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/following')
  getFollowing(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.usersService.getFollowing(id, user.id);
  }
}
