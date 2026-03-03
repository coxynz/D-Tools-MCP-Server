/**
 * Rate limiter for D-Tools API requests.
 *
 * The D-Tools SI API has rate limits to prevent abuse and ensure fair usage.
 * This module implements a token bucket algorithm to smooth out request rates
 * and prevent hitting the API limits.
 */

import logger from '../logger.js';

export interface RateLimiterOptions {
  /** Maximum number of requests allowed per window (default: 100) */
  maxRequests: number;
  /** Time window in milliseconds (default: 60000 = 1 minute) */
  windowMs: number;
  /** Whether to throw an error when rate limit is exceeded (default: false) */
  throwOnLimit?: boolean;
}

interface RequestRecord {
  timestamp: number;
  count: number;
}

/**
 * Token bucket rate limiter for API requests.
 *
 * Implements a sliding window rate limiting algorithm that tracks
 * request counts within a time window and delays or rejects requests
 * that would exceed the configured limits.
 */
export class RateLimiter {
  private maxRequests: number;
  private windowMs: number;
  private throwOnLimit: boolean;
  private requests: Map<string, RequestRecord> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(options: RateLimiterOptions) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.throwOnLimit = options.throwOnLimit ?? false;

    // Start cleanup interval to prevent memory leaks
    this.cleanupInterval = setInterval(() => this.cleanup(), this.windowMs);
  }

  /**
   * Check if a request is allowed and record it.
   *
   * @param key - Unique identifier for the rate limit bucket (e.g., 'api' or user ID)
   * @returns Promise that resolves when the request can proceed
   * @throws Error if throwOnLimit is true and rate limit is exceeded
   */
  async acquire(key: string = 'default'): Promise<void> {
    const now = Date.now();
    const record = this.requests.get(key);

    if (!record) {
      // First request for this key
      this.requests.set(key, { timestamp: now, count: 1 });
      return;
    }

    // Check if window has expired
    if (now - record.timestamp > this.windowMs) {
      // Reset the window
      this.requests.set(key, { timestamp: now, count: 1 });
      return;
    }

    // Check if within limit
    if (record.count < this.maxRequests) {
      record.count++;
      return;
    }

    // Rate limit exceeded
    const retryAfter = record.timestamp + this.windowMs - now;
    logger.warn(
      { key, retryAfterMs: retryAfter, count: record.count },
      'Rate limit exceeded, delaying request'
    );

    if (this.throwOnLimit) {
      throw new Error(
        `Rate limit exceeded. Try again in ${Math.ceil(retryAfter / 1000)} seconds.`
      );
    }

    // Wait until the window resets
    await this.delay(retryAfter);
    this.requests.set(key, { timestamp: Date.now(), count: 1 });
  }

  /**
   * Check if a request would be allowed without recording it.
   *
   * @param key - Unique identifier for the rate limit bucket
   * @returns Object containing allowed status and remaining requests
   */
  check(key: string = 'default'): { allowed: boolean; remaining: number; resetIn: number } {
    const now = Date.now();
    const record = this.requests.get(key);

    if (!record) {
      return { allowed: true, remaining: this.maxRequests, resetIn: 0 };
    }

    const timeSinceWindow = now - record.timestamp;

    if (timeSinceWindow > this.windowMs) {
      // Window has expired
      return { allowed: true, remaining: this.maxRequests, resetIn: 0 };
    }

    const remaining = Math.max(0, this.maxRequests - record.count);
    const resetIn = record.timestamp + this.windowMs - now;

    return { allowed: remaining > 0, remaining, resetIn };
  }

  /**
   * Get current rate limit status for a key.
   *
   * @param key - Unique identifier for the rate limit bucket
   */
  getStatus(key: string = 'default'): {
    limit: number;
    remaining: number;
    resetIn: number;
    windowMs: number;
  } {
    const check = this.check(key);
    return {
      limit: this.maxRequests,
      remaining: check.remaining,
      resetIn: check.resetIn,
      windowMs: this.windowMs,
    };
  }

  /**
   * Reset rate limit for a specific key or all keys.
   *
   * @param key - Key to reset, or undefined to reset all
   */
  reset(key?: string): void {
    if (key) {
      this.requests.delete(key);
      logger.debug({ key }, 'Rate limit reset for key');
    } else {
      this.requests.clear();
      logger.debug('Rate limit reset for all keys');
    }
  }

  /**
   * Stop the cleanup interval and release resources.
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.requests.clear();
  }

  /**
   * Clean up expired entries to prevent memory leaks.
   */
  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, record] of this.requests.entries()) {
      if (now - record.timestamp > this.windowMs) {
        this.requests.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug({ cleaned }, 'Cleaned up expired rate limit entries');
    }
  }

  /**
   * Promise-based delay helper.
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/**
 * Default rate limiter instance for D-Tools API.
 *
 * Configured with conservative defaults:
 * - 100 requests per minute
 * - Automatic retry on limit (no throwing)
 */
export const defaultRateLimiter = new RateLimiter({
  maxRequests: 100,
  windowMs: 60000, // 1 minute
  throwOnLimit: false,
});

/**
 * Higher-tier rate limiter for burst operations.
 *
 * Configured for higher throughput:
 * - 300 requests per minute
 * - Throws on limit (fail fast)
 */
export const burstRateLimiter = new RateLimiter({
  maxRequests: 300,
  windowMs: 60000,
  throwOnLimit: true,
});
