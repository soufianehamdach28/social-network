import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { PrismaService } from '../../prisma.service';
import sharp from 'sharp';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB
const SAFE_KEY_REGEX = /^[a-f0-9-]{36}\.(webp|gif|png|jpg)$/i;

type DetectedImageType = 'jpeg' | 'png' | 'webp' | 'gif';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly localUploadsDir: string;
  private bucketReady = false;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const endpointHost = this.config.get<string>('MINIO_ENDPOINT') || 'minio';
    const endpointPort = this.config.get<string>('MINIO_PORT') || '9000';
    const useSsl = this.config.get<string>('MINIO_USE_SSL') === 'true';
    const protocol = useSsl ? 'https' : 'http';

    this.bucket = this.config.get<string>('MINIO_BUCKET') || 'social-network';
    this.localUploadsDir = path.resolve(process.cwd(), 'uploads');

    this.s3 = new S3Client({
      endpoint: `${protocol}://${endpointHost}:${endpointPort}`,
      region: 'us-east-1',
      credentials: {
        accessKeyId: this.config.get<string>('MINIO_ACCESS_KEY') || 'minioadmin',
        secretAccessKey: this.config.get<string>('MINIO_SECRET_KEY') || 'minioadmin',
      },
      forcePathStyle: true,
    });
  }

  /**
   * Inspect magic bytes so spoofed MIME types or extensions are rejected.
   */
  private detectImageType(buffer: Buffer): DetectedImageType | null {
    if (buffer.length < 12) return null;

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'jpeg';
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'png';
    }
    // GIF: GIF87a or GIF89a
    const header6 = buffer.subarray(0, 6).toString('ascii');
    if (header6 === 'GIF87a' || header6 === 'GIF89a') {
      return 'gif';
    }
    // WebP: RIFF....WEBP
    if (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'webp';
    }

    return null;
  }

  private async ensureBucket(): Promise<void> {
    if (this.bucketReady) return;
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.bucketReady = true;
    } catch {
      await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      this.bucketReady = true;
    }
  }

  async uploadImage(
    userId: string,
    file: Express.Multer.File,
    publicBaseUrl: string,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('No image file provided');
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new BadRequestException('Image must be 8 MB or smaller');
    }

    const detected = this.detectImageType(file.buffer);
    if (!detected) {
      throw new BadRequestException(
        'Unsupported image format. Please upload a JPEG, PNG, WebP, or GIF image.',
      );
    }

    let finalBuffer: Buffer;
    let ext: string;
    let mimeType: string;
    let width: number | null = null;
    let height: number | null = null;

    try {
      if (detected === 'gif') {
        // Keep animated GIF frames intact
        const meta = await sharp(file.buffer, { animated: true }).metadata();
        finalBuffer = file.buffer;
        ext = 'gif';
        mimeType = 'image/gif';
        width = meta.width ?? null;
        height = meta.pageHeight ?? meta.height ?? null;
      } else {
        // Auto-orient, strip EXIF metadata, cap max dimension at 1920px, encode WebP
        const processed = await sharp(file.buffer)
          .rotate()
          .resize({
            width: 1920,
            height: 1920,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .webp({ quality: 84 })
          .toBuffer({ resolveWithObject: true });

        finalBuffer = processed.data;
        ext = 'webp';
        mimeType = 'image/webp';
        width = processed.info.width ?? null;
        height = processed.info.height ?? null;
      }
    } catch (err) {
      this.logger.warn(`Failed to process image: ${(err as Error).message}`);
      throw new BadRequestException('Invalid or corrupted image file');
    }

    const key = `${randomUUID()}.${ext}`;

    // Store in S3 (Silo/MinIO), falling back to local disk only if S3 is unavailable
    try {
      await this.ensureBucket();
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: finalBuffer,
          ContentType: mimeType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
    } catch (err) {
      this.logger.warn(
        `S3 upload failed (${(err as Error).message}); saving ${key} to local uploads folder`,
      );
      await fs.promises.mkdir(this.localUploadsDir, { recursive: true });
      await fs.promises.writeFile(path.join(this.localUploadsDir, key), finalBuffer);
    }

    const cleanBase = publicBaseUrl.replace(/\/+$/, '');
    const url = `${cleanBase}/media/file/${key}`;

    const record = await this.prisma.media.create({
      data: {
        user_id: userId,
        original_url: url,
        mime_type: mimeType,
        size_bytes: BigInt(finalBuffer.length),
        width,
        height,
      },
    });

    return {
      id: record.id,
      url,
      mime_type: mimeType,
      size_bytes: finalBuffer.length,
      width,
      height,
    };
  }

  async getFile(key: string): Promise<{
    stream: Readable;
    contentType: string;
    contentLength?: number;
  }> {
    if (!SAFE_KEY_REGEX.test(key)) {
      throw new NotFoundException('Media file not found');
    }

    const ext = key.split('.').pop()?.toLowerCase();
    const fallbackType =
      ext === 'gif'
        ? 'image/gif'
        : ext === 'png'
          ? 'image/png'
          : ext === 'jpg'
            ? 'image/jpeg'
            : 'image/webp';

    // Try S3 first
    try {
      const result = await this.s3.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      if (result.Body) {
        return {
          stream: result.Body as Readable,
          contentType: result.ContentType || fallbackType,
          contentLength: result.ContentLength,
        };
      }
    } catch {
      // Fall through to local disk check
    }

    // Try local fallback
    const localPath = path.join(this.localUploadsDir, key);
    if (fs.existsSync(localPath)) {
      const stat = await fs.promises.stat(localPath);
      return {
        stream: fs.createReadStream(localPath),
        contentType: fallbackType,
        contentLength: stat.size,
      };
    }

    throw new NotFoundException('Media file not found');
  }
}
