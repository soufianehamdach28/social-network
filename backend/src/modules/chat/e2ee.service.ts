import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CacheService } from '../cache/cache.service';
import { PublishPublicKeyDto, SaveKeyBackupDto } from './dto/e2ee.dto';

@Injectable()
export class E2eeService {
  constructor(
    private prisma: PrismaService,
    @Optional() private cache?: CacheService,
  ) {}

  /**
   * Ensure the submitted JWK is a valid public-only ECDH P-256 key (never accept private `d` parameter).
   */
  private validatePublicJwk(raw: string): string {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new BadRequestException('Invalid public key JWK JSON');
    }

    if (
      !parsed ||
      parsed.kty !== 'EC' ||
      parsed.crv !== 'P-256' ||
      typeof parsed.x !== 'string' ||
      typeof parsed.y !== 'string'
    ) {
      throw new BadRequestException('Public key must be a valid ECDH P-256 JWK');
    }

    if ('d' in parsed && parsed.d) {
      throw new BadRequestException('Private key material must never be uploaded as a public key');
    }

    // Store normalized public-only JWK
    return JSON.stringify({
      crv: 'P-256',
      kty: 'EC',
      x: parsed.x,
      y: parsed.y,
    });
  }

  async getMyKeyBundle(userId: string) {
    const row = await this.prisma.user_encryption_keys.findUnique({
      where: { user_id: userId },
    });

    if (!row) {
      return {
        has_key: false,
        has_backup: false,
        public_key_jwk: null,
        key_fingerprint: null,
        encrypted_private_key: null,
        backup_salt: null,
        backup_iv: null,
        backup_iterations: null,
        backup_updated_at: null,
      };
    }

    return {
      has_key: true,
      has_backup: Boolean(row.encrypted_private_key && row.backup_salt && row.backup_iv),
      public_key_jwk: row.public_key_jwk,
      key_fingerprint: row.key_fingerprint,
      encrypted_private_key: row.encrypted_private_key,
      backup_salt: row.backup_salt,
      backup_iv: row.backup_iv,
      backup_iterations: row.backup_iterations,
      backup_updated_at: row.backup_updated_at,
    };
  }

  async publishPublicKey(userId: string, dto: PublishPublicKeyDto) {
    const cleanJwk = this.validatePublicJwk(dto.public_key_jwk);
    const now = new Date();

    const row = await this.prisma.user_encryption_keys.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        public_key_jwk: cleanJwk,
        key_fingerprint: dto.key_fingerprint.trim(),
        updated_at: now,
      },
      update: {
        public_key_jwk: cleanJwk,
        key_fingerprint: dto.key_fingerprint.trim(),
        updated_at: now,
        ...(dto.clear_backup
          ? {
              encrypted_private_key: null,
              backup_salt: null,
              backup_iv: null,
              backup_iterations: null,
              backup_updated_at: null,
            }
          : {}),
      },
    });

    await this.cache?.del(`e2ee:pub:${userId}`);

    return {
      user_id: row.user_id,
      public_key_jwk: row.public_key_jwk,
      key_fingerprint: row.key_fingerprint,
      has_backup: Boolean(row.encrypted_private_key && row.backup_salt && row.backup_iv),
    };
  }

  async saveKeyBackup(userId: string, dto: SaveKeyBackupDto) {
    const cleanJwk = this.validatePublicJwk(dto.public_key_jwk);
    const now = new Date();

    const row = await this.prisma.user_encryption_keys.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        public_key_jwk: cleanJwk,
        key_fingerprint: dto.key_fingerprint.trim(),
        encrypted_private_key: dto.encrypted_private_key,
        backup_salt: dto.backup_salt,
        backup_iv: dto.backup_iv,
        backup_iterations: dto.backup_iterations,
        backup_updated_at: now,
        updated_at: now,
      },
      update: {
        public_key_jwk: cleanJwk,
        key_fingerprint: dto.key_fingerprint.trim(),
        encrypted_private_key: dto.encrypted_private_key,
        backup_salt: dto.backup_salt,
        backup_iv: dto.backup_iv,
        backup_iterations: dto.backup_iterations,
        backup_updated_at: now,
        updated_at: now,
      },
    });

    await this.cache?.del(`e2ee:pub:${userId}`);

    return {
      has_backup: true,
      key_fingerprint: row.key_fingerprint,
      backup_updated_at: row.backup_updated_at,
    };
  }

  async removeKeyBackup(userId: string) {
    await this.prisma.user_encryption_keys.updateMany({
      where: { user_id: userId },
      data: {
        encrypted_private_key: null,
        backup_salt: null,
        backup_iv: null,
        backup_iterations: null,
        backup_updated_at: null,
      },
    });
    return { has_backup: false };
  }

  async getPublicKeyForUser(targetUserId: string) {
    const cacheKey = `e2ee:pub:${targetUserId}`;
    const compute = async () => {
      const row = await this.prisma.user_encryption_keys.findUnique({
        where: { user_id: targetUserId },
        select: {
          user_id: true,
          public_key_jwk: true,
          key_fingerprint: true,
          updated_at: true,
        },
      });
      if (!row) {
        return {
          user_id: targetUserId,
          has_key: false,
          public_key_jwk: null,
          key_fingerprint: null,
        };
      }
      return {
        user_id: row.user_id,
        has_key: true,
        public_key_jwk: row.public_key_jwk,
        key_fingerprint: row.key_fingerprint,
      };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 120, compute) : compute();
  }
}
