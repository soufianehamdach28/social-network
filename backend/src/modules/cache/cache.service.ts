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

  private isReady(): boolean {
    return Boolean(this.client && this.client.status === 'ready');
  }

  /**
   * Fail-open read-through cache:
   * Returns cached JSON if available, otherwise executes `fetcher()`,
   * stores the result with `ttlSeconds`, and returns it.
   * Never throws on Redis connectivity errors so API requests always succeed.
   */
  async getOrSet<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    if (this.isReady()) {
      try {
        const cached = await this.client.get(key);
        if (cached !== null) {
          return JSON.parse(cached) as T;
        }
      } catch (err) {
        this.logger.warn(`Cache GET failed for "${key}": ${(err as Error).message}`);
      }
    }

    const data = await fetcher();

    if (this.isReady() && data !== undefined) {
      try {
        await this.client.setex(key, ttlSeconds, JSON.stringify(data));
      } catch (err) {
        this.logger.warn(`Cache SET failed for "${key}": ${(err as Error).message}`);
      }
    }

    return data;
  }

  /** Get a cached value */
  async get<T>(key: string): Promise<T | null> {
    if (!this.isReady()) return null;
    try {
      const cached = await this.client.get(key);
      return cached ? (JSON.parse(cached) as T) : null;
    } catch (err) {
      this.logger.warn(`Cache GET failed for "${key}": ${(err as Error).message}`);
      return null;
    }
  }

  /** Set a value with TTL */
  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!this.isReady()) return;
    try {
      await this.client.setex(key, ttlSeconds, JSON.stringify(value));
    } catch (err) {
      this.logger.warn(`Cache SET failed for "${key}": ${(err as Error).message}`);
    }
  }

  /** Delete a specific key */
  async del(key: string): Promise<void> {
    if (!this.isReady()) return;
    try {
      await this.client.del(key);
    } catch (err) {
      this.logger.warn(`Cache DEL failed for "${key}": ${(err as Error).message}`);
    }
  }

  /**
   * Invalidate all keys matching a pattern.
   *
   * Uses cursor-based SCAN (non-blocking, O(N/COUNT) per iteration) instead of
   * the blocking KEYS command. Safe for use in production Redis instances where
   * KEYS would stall the event loop at large keyspaces.
   */
  async invalidate(pattern: string): Promise<number> {
    if (!this.isReady()) return 0;
    try {
      let cursor = '0';
      let totalDeleted = 0;

      do {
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
    } catch (err) {
      this.logger.warn(`Cache INVALIDATE failed for "${pattern}": ${(err as Error).message}`);
      return 0;
    }
  }

  /** Invalidate multiple key patterns in parallel (fail-open). */
  async invalidateMany(patterns: string[]): Promise<void> {
    if (!this.isReady() || patterns.length === 0) return;
    await Promise.all(patterns.map((pattern) => this.invalidate(pattern)));
  }

  // ─── HASH OPERATIONS (for online users, etc.) ─────────

  async hset(key: string, field: string, value: string): Promise<void> {
    if (!this.isReady()) return;
    await this.client.hset(key, field, value);
  }

  async hdel(key: string, field: string): Promise<void> {
    if (!this.isReady()) return;
    await this.client.hdel(key, field);
  }

  async hget(key: string, field: string): Promise<string | null> {
    if (!this.isReady()) return null;
    return this.client.hget(key, field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    if (!this.isReady()) return {};
    return this.client.hgetall(key);
  }
}
