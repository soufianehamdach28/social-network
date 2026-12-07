import { CacheService } from './cache.service';

describe('CacheService', () => {
  let service: CacheService;
  let mockRedis: {
    status: string;
    get: jest.Mock;
    setex: jest.Mock;
    del: jest.Mock;
    scan: jest.Mock;
  };

  beforeEach(() => {
    service = new CacheService();
    mockRedis = {
      status: 'ready',
      get: jest.fn(),
      setex: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
      scan: jest.fn(),
    };
    (service as any).client = mockRedis;
  });

  it('returns cached JSON on hit without calling fetcher', async () => {
    mockRedis.get.mockResolvedValue(JSON.stringify({ posts: ['p1'] }));
    const fetcher = jest.fn().mockResolvedValue({ posts: ['db'] });

    const result = await service.getOrSet('feed:u1:20:first', 45, fetcher);

    expect(result).toEqual({ posts: ['p1'] });
    expect(fetcher).not.toHaveBeenCalled();
    expect(mockRedis.setex).not.toHaveBeenCalled();
  });

  it('calls fetcher on miss and caches result with TTL', async () => {
    mockRedis.get.mockResolvedValue(null);
    const fetcher = jest.fn().mockResolvedValue({ posts: ['db1'] });

    const result = await service.getOrSet('feed:u1:20:first', 45, fetcher);

    expect(result).toEqual({ posts: ['db1'] });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(mockRedis.setex).toHaveBeenCalledWith(
      'feed:u1:20:first',
      45,
      JSON.stringify({ posts: ['db1'] }),
    );
  });

  it('fails open when Redis is unavailable or throws', async () => {
    mockRedis.get.mockRejectedValue(new Error('ECONNREFUSED'));
    const fetcher = jest.fn().mockResolvedValue({ ok: true });

    const result = await service.getOrSet('profile:u1:v:u2', 60, fetcher);

    expect(result).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('invalidates matching keys across patterns via SCAN', async () => {
    mockRedis.scan
      .mockResolvedValueOnce(['0', ['feed:u1:20:first', 'feed:u2:20:first']])
      .mockResolvedValueOnce(['0', ['discover:u1:20']]);

    await service.invalidateMany(['feed:*', 'discover:*']);

    expect(mockRedis.del).toHaveBeenCalledWith('feed:u1:20:first', 'feed:u2:20:first');
    expect(mockRedis.del).toHaveBeenCalledWith('discover:u1:20');
  });
});
