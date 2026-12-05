import {
  Controller,
  Post,
  Get,
  Param,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { MediaService } from './media.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  /**
   * POST /media/upload — upload an image or GIF from device
   */
  @UseGuards(JwtAuthGuard)
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  async upload(
    @CurrentUser() user: JwtUser,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('Please select an image file to upload');
    }

    const configuredBase = process.env.PUBLIC_API_URL;
    const forwardedProto = req.headers['x-forwarded-proto'];
    const proto = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto || req.protocol || 'http';
    const host = req.get('host') || `localhost:${process.env.PORT || 8000}`;
    const baseUrl = configuredBase || `${proto}://${host}`;

    return this.mediaService.uploadImage(user.id, file, baseUrl);
  }

  /**
   * GET /media/file/:key — serve uploaded image/GIF with immutable caching
   */
  @Get('file/:key')
  async serveFile(@Param('key') key: string, @Res() res: Response) {
    const { stream, contentType, contentLength } = await this.mediaService.getFile(key);

    res.setHeader('Content-Type', contentType);
    if (contentLength !== undefined) {
      res.setHeader('Content-Length', String(contentLength));
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).end();
      } else {
        res.end();
      }
    });

    stream.pipe(res);
  }
}
