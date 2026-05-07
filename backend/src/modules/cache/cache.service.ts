import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private client: Redis;

  async onModuleInit() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });

    this.client.on('connect', () => this.logger.log('Redis connected'));
    this.client.on('error', (err) => this.logger.error('Redis error', err.message));
  }

  async onModuleDestroy() {
    await this.client?.quit();
  }

  /** Get the raw Redis client for advanced operations */
  getClient(): Redis {
    return this.client;
  }

  /** Get a cached value, or run the fetcher and cache the result */
  async getOrSet<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    const cached = await this.client.get(key);
    if (cached) {
      return JSON.parse(cached) as T;
    }

    const data = await fetcher();
    await this.client.setex(key, ttlSeconds, JSON.stringify(data));
    return data;
  }

  /** Get a cached value */
  async get<T>(key: string): Promise<T | null> {
    const cached = await this.client.get(key);
    return cached ? (JSON.parse(cached) as T) : null;
  }

  /** Set a value with TTL */
  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.client.setex(key, ttlSeconds, JSON.stringify(value));
  }

  /** Delete a specific key */
  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /**
   * Invalidate all keys matching a pattern.
   *
   * Uses cursor-based SCAN (non-blocking, O(N/COUNT) per iteration) instead of
   * the blocking KEYS command. Safe for use in production Redis instances where
   * KEYS would stall the event loop at large keyspaces.
   */
  async invalidate(pattern: string): Promise<number> {
    let cursor = '0';
    let totalDeleted = 0;

    do {
      // SCAN returns [nextCursor, keys]
      const [nextCursor, keys] = await this.client.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        100,
      );
      cursor = nextCursor;

      if (keys.length > 0) {
        await this.client.del(...keys);
        totalDeleted += keys.length;
      }
    } while (cursor !== '0');

    return totalDeleted;
  }

  // ─── HASH OPERATIONS (for online users, etc.) ─────────

  async hset(key: string, field: string, value: string): Promise<void> {
    await this.client.hset(key, field, value);
  }

  async hdel(key: string, field: string): Promise<void> {
    await this.client.hdel(key, field);
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.client.hget(key, field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }
}
