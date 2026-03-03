import { describe, it, expect } from 'vitest';
import {
  generateRequestId,
  runWithContext,
  getCurrentContext,
  getRequestId,
  setMetadata,
  getMetadata,
  getRequestDuration,
  getLogContext,
} from '../lib/request-context.js';

describe('Request Context', () => {
  describe('generateRequestId', () => {
    it('should generate unique UUIDs', () => {
      const id1 = generateRequestId();
      const id2 = generateRequestId();
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });
  });

  describe('runWithContext', () => {
    it('should establish context for synchronous operations', () => {
      const context = {
        requestId: 'test-123',
        startTime: Date.now(),
        metadata: {},
      };

      runWithContext(context, () => {
        expect(getCurrentContext()).toBe(context);
        expect(getRequestId()).toBe('test-123');
      });
    });

    it('should establish context for async operations', async () => {
      const context = {
        requestId: 'test-456',
        startTime: Date.now(),
        metadata: {},
      };

      await runWithContext(context, async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(getCurrentContext()).toBe(context);
        expect(getRequestId()).toBe('test-456');
      });
    });

    it('should not leak context outside of callback', () => {
      const context = {
        requestId: 'test-789',
        startTime: Date.now(),
        metadata: {},
      };

      runWithContext(context, () => {
        expect(getCurrentContext()).toBeDefined();
      });

      expect(getCurrentContext()).toBeUndefined();
    });

    it('should return callback result', () => {
      const result = runWithContext(
        { requestId: 'test', startTime: Date.now(), metadata: {} },
        () => 'success'
      );
      expect(result).toBe('success');
    });

    it('should handle async return values', async () => {
      const result = await runWithContext(
        { requestId: 'test', startTime: Date.now(), metadata: {} },
        async () => Promise.resolve('async-success')
      );
      expect(result).toBe('async-success');
    });
  });

  describe('getRequestId', () => {
    it('should return requestId from context', () => {
      const context = {
        requestId: 'my-request-id',
        startTime: Date.now(),
        metadata: {},
      };

      runWithContext(context, () => {
        expect(getRequestId()).toBe('my-request-id');
      });
    });

    it('should return "unknown" when no context', () => {
      expect(getRequestId()).toBe('unknown');
    });
  });

  describe('metadata', () => {
    it('should set and get metadata', () => {
      const context = {
        requestId: 'test',
        startTime: Date.now(),
        metadata: {},
      };

      runWithContext(context, () => {
        setMetadata('userId', 'user-123');
        expect(getMetadata('userId')).toBe('user-123');
      });
    });

    it('should return false when setting metadata outside context', () => {
      const result = setMetadata('key', 'value');
      expect(result).toBe(false);
    });

    it('should return undefined when getting metadata outside context', () => {
      expect(getMetadata('key')).toBeUndefined();
    });
  });

  describe('getRequestDuration', () => {
    it('should return duration within context', async () => {
      const context = {
        requestId: 'test',
        startTime: Date.now() - 100, // Started 100ms ago
        metadata: {},
      };

      runWithContext(context, () => {
        const duration = getRequestDuration();
        expect(duration).toBeGreaterThanOrEqual(100);
      });
    });

    it('should return 0 outside context', () => {
      expect(getRequestDuration()).toBe(0);
    });
  });

  describe('getLogContext', () => {
    it('should return context fields for logging', () => {
      const startTime = Date.now() - 50;
      const context = {
        requestId: 'log-test',
        startTime,
        metadata: { userId: 'user-123' },
      };

      runWithContext(context, () => {
        const logContext = getLogContext();
        expect(logContext.requestId).toBe('log-test');
        expect(logContext.userId).toBe('user-123');
        expect(logContext.requestDurationMs).toBeGreaterThanOrEqual(50);
      });
    });

    it('should return empty object outside context', () => {
      expect(getLogContext()).toEqual({});
    });
  });
});
