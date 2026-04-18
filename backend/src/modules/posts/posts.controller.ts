import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { PostsService } from './posts.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  // ─── POSTS CRUD ───────────────────────────────────────

  /**
   * POST /posts — create a new post
   */
  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreatePostDto) {
    return this.postsService.create(user.id, dto);
  }

  /**
   * GET /posts — list all public posts
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  findAll() {
    return this.postsService.findAll();
  }

  /**
   * GET /posts/:id — get single post
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.findOne(id, user.id);
  }

  /**
   * PATCH /posts/:id — edit own post
   */
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: UpdatePostDto) {
    return this.postsService.update(id, user.id, dto);
  }

  /**
   * DELETE /posts/:id — delete own post
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.remove(id, user.id);
  }

  // ─── LIKES ────────────────────────────────────────────

  /**
   * POST /posts/:id/like — like a post
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/like')
  likePost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.likePost(id, user.id);
  }

  /**
   * DELETE /posts/:id/like — unlike a post
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id/like')
  unlikePost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.unlikePost(id, user.id);
  }

  // ─── COMMENTS ─────────────────────────────────────────

  /**
   * GET /posts/:id/comments — fetch threaded comments
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/comments')
  getComments(@Param('id') id: string) {
    return this.postsService.getComments(id);
  }

  /**
   * POST /posts/:id/comments — add a comment
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments')
  addComment(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: CreateCommentDto) {
    return this.postsService.addComment(id, user.id, dto);
  }

  /**
   * DELETE /comments/:commentId — delete own comment
   * Note: uses /posts/comments/:commentId prefix due to controller scope
   */
  @UseGuards(JwtAuthGuard)
  @Delete('comments/:commentId')
  removeComment(@Param('commentId') commentId: string, @CurrentUser() user: any) {
    return this.postsService.removeComment(commentId, user.id);
  }

  // ─── SAVED POSTS ──────────────────────────────────────

  /**
   * POST /posts/:id/save — bookmark a post
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/save')
  savePost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.savePost(id, user.id);
  }

  /**
   * DELETE /posts/:id/save — remove bookmark
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id/save')
  unsavePost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.unsavePost(id, user.id);
  }

  /**
   * GET /posts/saved — list all my bookmarks
   */
  @UseGuards(JwtAuthGuard)
  @Get('saved/me')
  getSavedPosts(@CurrentUser() user: any) {
    return this.postsService.getSavedPosts(user.id);
  }
}
