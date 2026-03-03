import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { RateLimiter } from '../lib/rate-limiter.js';

describe('RateLimiter', () => {
  let limiter: RateLimiter;

  afterEach(() => {
    limiter?.destroy();
  });

  describe('basic functionality', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 3,
        windowMs: 1000, // 1 second for testing
      });
    });

    it('should allow requests within limit', async () => {
      await expect(limiter.acquire()).resolves.not.toThrow();
      await expect(limiter.acquire()).resolves.not.toThrow();
      await expect(limiter.acquire()).resolves.not.toThrow();
    });

    it('should track request count', async () => {
      await limiter.acquire();
      await limiter.acquire();
      const status = limiter.getStatus();
      expect(status.remaining).toBe(1);
    });

    it('should reset after window expires', async () => {
      await limiter.acquire();
      await limiter.acquire();
      await limiter.acquire();

      // Wait for window to expire
      await new Promise((resolve) => setTimeout(resolve, 1100));

      const status = limiter.getStatus();
      expect(status.remaining).toBe(3);
    });
  });

  describe('check method', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 2,
        windowMs: 1000,
      });
    });

    it('should return allowed=true when under limit', () => {
      const result = limiter.check();
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2);
    });

    it('should return allowed=false when at limit', async () => {
      await limiter.acquire();
      await limiter.acquire();
      const result = limiter.check();
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });
  });

  describe('reset', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 2,
        windowMs: 60000,
      });
    });

    it('should reset specific key', async () => {
      await limiter.acquire('key1');
      await limiter.acquire('key1');

      limiter.reset('key1');

      const status = limiter.getStatus('key1');
      expect(status.remaining).toBe(2);
    });

    it('should reset all keys', async () => {
      await limiter.acquire('key1');
      await limiter.acquire('key2');

      limiter.reset();

      expect(limiter.getStatus('key1').remaining).toBe(2);
      expect(limiter.getStatus('key2').remaining).toBe(2);
    });
  });

  describe('throwOnLimit', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 1,
        windowMs: 60000,
        throwOnLimit: true,
      });
    });

    it('should throw when limit exceeded', async () => {
      await limiter.acquire();
      await expect(limiter.acquire()).rejects.toThrow('Rate limit exceeded');
    });
  });

  describe('key isolation', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 2,
        windowMs: 60000,
      });
    });

    it('should track different keys separately', async () => {
      await limiter.acquire('user1');
      await limiter.acquire('user1');
      await limiter.acquire('user2');

      expect(limiter.getStatus('user1').remaining).toBe(0);
      expect(limiter.getStatus('user2').remaining).toBe(1);
    });
  });

  describe('getStatus', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 5,
        windowMs: 10000,
      });
    });

    it('should return complete status', async () => {
      await limiter.acquire();
      await limiter.acquire();

      const status = limiter.getStatus();
      expect(status.limit).toBe(5);
      expect(status.remaining).toBe(3);
      expect(status.windowMs).toBe(10000);
      expect(status.resetIn).toBeGreaterThan(0);
    });
  });

  describe('delay behavior', () => {
    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 1,
        windowMs: 100, // 100ms for quick test
        throwOnLimit: false,
      });
    });

    it('should delay requests over limit until window resets', async () => {
      const start = Date.now();
      await limiter.acquire();
      await limiter.acquire(); // This should wait
      const elapsed = Date.now() - start;

      expect(elapsed).toBeGreaterThanOrEqual(100);
    });
  });
});
