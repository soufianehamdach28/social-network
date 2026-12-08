import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { PostsService } from './posts.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { RepostPostDto } from './dto/repost-post.dto';
import { RecordViewsDto } from './dto/record-views.dto';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  // ─── POSTS CRUD ───────────────────────────────────────

  /**
   * POST /posts — create a new post
   */
  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: JwtUser, @Body() dto: CreatePostDto) {
    return this.postsService.create(user.id, dto);
  }

  /**
   * GET /posts — list all public posts
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  findAll(@CurrentUser() user: JwtUser) {
    return this.postsService.findAll(user.id);
  }

  // ─── SAVED POSTS ──────────────────────────────────────
  // NOTE: This MUST be declared before GET :id to prevent "saved" being
  // treated as a UUID param and causing a Prisma validation error.

  /**
   * GET /posts/saved/me — list all my bookmarked posts
   */
  @UseGuards(JwtAuthGuard)
  @Get('saved/me')
  getSavedPosts(@CurrentUser() user: JwtUser) {
    return this.postsService.getSavedPosts(user.id);
  }

  /**
   * POST /posts/views — record unique views for a batch of posts (1 view per user per post)
   */
  @UseGuards(JwtAuthGuard)
  @Post('views')
  recordViews(@CurrentUser() user: JwtUser, @Body() dto: RecordViewsDto) {
    return this.postsService.recordViews(dto.post_ids, user.id);
  }

  // ─── COMMENTS (static segment before :id) ─────────────

  /**
   * DELETE /posts/comments/:commentId — delete own comment
   */
  @UseGuards(JwtAuthGuard)
  @Delete('comments/:commentId')
  removeComment(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.postsService.removeComment(commentId, user.id);
  }

  // ─── PARAMETERISED ROUTES (must come after all static routes) ───

  /**
   * GET /posts/:id/public — unauthenticated public post view (strictly public posts & public authors only)
   */
  @Get(':id/public')
  findOnePublic(@Param('id', ParseUUIDPipe) id: string) {
    return this.postsService.findOnePublic(id);
  }

  /**
   * GET /posts/:id — get single post
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.findOne(id, user.id);
  }

  /**
   * PATCH /posts/:id — edit own post
   */
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser, @Body() dto: UpdatePostDto) {
    return this.postsService.update(id, user.id, dto);
  }

  /**
   * DELETE /posts/:id — delete own post
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.remove(id, user.id);
  }

  // ─── LIKES ────────────────────────────────────────────

  /**
   * POST /posts/:id/like — like a post
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/like')
  likePost(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.likePost(id, user.id);
  }

  /**
   * DELETE /posts/:id/like — unlike a post
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id/like')
  unlikePost(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.unlikePost(id, user.id);
  }

  // ─── COMMENTS ─────────────────────────────────────────

  /**
   * GET /posts/:id/comments — fetch threaded comments
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id/comments')
  getComments(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.getComments(id, user.id);
  }

  /**
   * POST /posts/:id/comments — add a comment
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments')
  addComment(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser, @Body() dto: CreateCommentDto) {
    return this.postsService.addComment(id, user.id, dto);
  }

  // ─── VIEWS ────────────────────────────────────────────

  /**
   * POST /posts/:id/view — record a unique view for a single post (1 view per user)
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/view')
  recordView(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.recordView(id, user.id);
  }

  // ─── REPOSTS ──────────────────────────────────────────

  /**
   * POST /posts/:id/repost — repost or quote-repost with optional custom caption
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/repost')
  repostPost(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
    @Body() dto: RepostPostDto,
  ) {
    return this.postsService.repost(id, user.id, dto);
  }

  // ─── SAVED POSTS (per-post actions) ───────────────────

  /**
   * POST /posts/:id/save — bookmark a post
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/save')
  savePost(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.savePost(id, user.id);
  }

  /**
   * DELETE /posts/:id/save — remove bookmark
   */
  @UseGuards(JwtAuthGuard)
  @Delete(':id/save')
  unsavePost(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.postsService.unsavePost(id, user.id);
  }
}

