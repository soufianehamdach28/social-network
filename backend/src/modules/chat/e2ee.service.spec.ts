import { BadRequestException } from '@nestjs/common';
import { E2eeService } from './e2ee.service';

describe('E2eeService zero-knowledge validation', () => {
  const mockPrisma: any = {
    user_encryption_keys: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  let service: E2eeService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new E2eeService(mockPrisma);
  });

  it('rejects any public key JWK that contains private key material (d)', async () => {
    const leakedPrivateJwk = JSON.stringify({
      kty: 'EC',
      crv: 'P-256',
      x: 'abc',
      y: 'def',
      d: 'SECRET_PRIVATE_SCALAR',
    });

    await expect(
      service.publishPublicKey('user-1', {
        public_key_jwk: leakedPrivateJwk,
        key_fingerprint: 'a'.repeat(64),
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.user_encryption_keys.upsert).not.toHaveBeenCalled();
  });

  it('normalizes and stores valid public-only ECDH P-256 JWKs', async () => {
    const rawPub = JSON.stringify({
      kty: 'EC',
      crv: 'P-256',
      x: 'x-coord',
      y: 'y-coord',
      ext: true,
    });
    const normalized = JSON.stringify({
      crv: 'P-256',
      kty: 'EC',
      x: 'x-coord',
      y: 'y-coord',
    });

    mockPrisma.user_encryption_keys.upsert.mockResolvedValue({
      user_id: 'user-1',
      public_key_jwk: normalized,
      key_fingerprint: 'f'.repeat(64),
      encrypted_private_key: null,
      backup_salt: null,
      backup_iv: null,
    });

    const result = await service.publishPublicKey('user-1', {
      public_key_jwk: rawPub,
      key_fingerprint: 'f'.repeat(64),
    });

    expect(result.public_key_jwk).toBe(normalized);
    expect(result.has_backup).toBe(false);
  });

  it('never exposes backup blobs when looking up another user public key', async () => {
    mockPrisma.user_encryption_keys.findUnique.mockResolvedValue({
      user_id: 'user-2',
      public_key_jwk: '{"crv":"P-256","kty":"EC","x":"1","y":"2"}',
      key_fingerprint: 'e'.repeat(64),
      updated_at: new Date(),
    });

    const res = await service.getPublicKeyForUser('user-2');
    expect(res).toEqual({
      user_id: 'user-2',
      has_key: true,
      public_key_jwk: '{"crv":"P-256","kty":"EC","x":"1","y":"2"}',
      key_fingerprint: 'e'.repeat(64),
    });
    expect('encrypted_private_key' in res).toBe(false);
  });
});
