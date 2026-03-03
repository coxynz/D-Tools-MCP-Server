/**
 * Performance and Load Tests for D-Tools MCP Server
 *
 * These tests measure:
 * - Concurrent request handling (10, 25, 50 concurrent)
 * - Response time percentiles (p50, p95, p99)
 * - Rate limiter behavior under load
 * - Memory usage tracking
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { spawn, ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { RateLimiter } from '../lib/rate-limiter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Test configuration
const MOCK_API_PORT = 3456;
const TEST_API_KEY = 'test-api-key';

// Helper to calculate percentiles
function calculatePercentile(sortedArray: number[], percentile: number): number {
  const index = Math.ceil((percentile / 100) * sortedArray.length) - 1;
  return sortedArray[Math.max(0, index)];
}

// Helper to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Load test result type
interface LoadTestResult {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  errorRate: number;
  requestsPerSecond: number;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  p50: number;
  p95: number;
  p99: number;
  duration: number;
  memoryBefore: NodeJS.MemoryUsage;
  memoryAfter: NodeJS.MemoryUsage;
}

// Run concurrent requests against the mock API
async function runConcurrentLoadTest(
  concurrency: number,
  totalRequests: number,
  endpoint: string = '/SI/Subscribe/Projects'
): Promise<LoadTestResult> {
  const memoryBefore = process.memoryUsage();
  const startTime = Date.now();
  const responseTimes: number[] = [];
  let successfulRequests = 0;
  let failedRequests = 0;

  const makeRequest = async (): Promise<void> => {
    const reqStart = Date.now();
    try {
      const response = await fetch(`http://localhost:${MOCK_API_PORT}${endpoint}`, {
        headers: { 'X-DTSI-ApiKey': TEST_API_KEY },
      });
      const duration = Date.now() - reqStart;
      responseTimes.push(duration);
      if (response.ok) {
        successfulRequests++;
      } else {
        failedRequests++;
      }
    } catch (error) {
      const duration = Date.now() - reqStart;
      responseTimes.push(duration);
      failedRequests++;
    }
  };

  // Run requests in batches to control concurrency
  const batches = Math.ceil(totalRequests / concurrency);
  for (let i = 0; i < batches; i++) {
    const batchSize = Math.min(concurrency, totalRequests - i * concurrency);
    const batch = Array.from({ length: batchSize }, () => makeRequest());
    await Promise.all(batch);
  }

  const duration = Date.now() - startTime;
  const memoryAfter = process.memoryUsage();

  // Sort for percentile calculation
  const sortedTimes = responseTimes.sort((a, b) => a - b);

  return {
    totalRequests,
    successfulRequests,
    failedRequests,
    errorRate: (failedRequests / totalRequests) * 100,
    requestsPerSecond: (totalRequests / duration) * 1000,
    avgResponseTime: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
    minResponseTime: sortedTimes[0] || 0,
    maxResponseTime: sortedTimes[sortedTimes.length - 1] || 0,
    p50: calculatePercentile(sortedTimes, 50),
    p95: calculatePercentile(sortedTimes, 95),
    p99: calculatePercentile(sortedTimes, 99),
    duration,
    memoryBefore,
    memoryAfter,
  };
}

describe('Performance Tests', () => {
  let mockServer: ChildProcess;
  let serverReady = false;

  beforeAll(async () => {
    // Start mock API server
    const mockServerPath = join(__dirname, '../../mock-api/server.js');
    mockServer = spawn('node', [mockServerPath], {
      env: { ...process.env, MOCK_API_PORT: String(MOCK_API_PORT) },
      stdio: 'pipe',
    });

    // Wait for mock server to be ready
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Mock server failed to start within 5 seconds'));
      }, 5000);

      mockServer.stdout?.on('data', (data) => {
        const output = data.toString();
        if (output.includes('Mock D-Tools System Integrator API Server')) {
          clearTimeout(timeout);
          serverReady = true;
          resolve();
        }
      });

      mockServer.stderr?.on('data', (data) => {
        console.error('Mock server error:', data.toString());
      });

      mockServer.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    // Add small delay to ensure server is fully ready
    await new Promise((resolve) => setTimeout(resolve, 500));
  }, 10000);

  afterAll(async () => {
    if (mockServer) {
      mockServer.kill('SIGINT');
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });

  describe('Concurrent Request Handling', () => {
    it('should handle 10 concurrent requests efficiently', async () => {
      const result = await runConcurrentLoadTest(10, 50);

      expect(result.errorRate).toBe(0);
      expect(result.p95).toBeLessThan(500); // 95% under 500ms
      expect(result.requestsPerSecond).toBeGreaterThan(10);

      console.log('\n📊 10 Concurrent Requests Results:');
      console.log(`   Total: ${result.totalRequests}, Success: ${result.successfulRequests}, Failed: ${result.failedRequests}`);
      console.log(`   RPS: ${result.requestsPerSecond.toFixed(2)}, Avg: ${result.avgResponseTime.toFixed(2)}ms`);
      console.log(`   p50: ${result.p50}ms, p95: ${result.p95}ms, p99: ${result.p99}ms`);
    }, 30000);

    it('should handle 25 concurrent requests', async () => {
      const result = await runConcurrentLoadTest(25, 100);

      expect(result.errorRate).toBeLessThan(5); // Less than 5% errors
      expect(result.p95).toBeLessThan(1000); // 95% under 1s

      console.log('\n📊 25 Concurrent Requests Results:');
      console.log(`   Total: ${result.totalRequests}, Success: ${result.successfulRequests}, Failed: ${result.failedRequests}`);
      console.log(`   RPS: ${result.requestsPerSecond.toFixed(2)}, Avg: ${result.avgResponseTime.toFixed(2)}ms`);
      console.log(`   p50: ${result.p50}ms, p95: ${result.p95}ms, p99: ${result.p99}ms`);
    }, 30000);

    it('should handle 50 concurrent requests', async () => {
      const result = await runConcurrentLoadTest(50, 150);

      expect(result.errorRate).toBeLessThan(10); // Less than 10% errors
      expect(result.p99).toBeLessThan(2000); // 99% under 2s

      console.log('\n📊 50 Concurrent Requests Results:');
      console.log(`   Total: ${result.totalRequests}, Success: ${result.successfulRequests}, Failed: ${result.failedRequests}`);
      console.log(`   RPS: ${result.requestsPerSecond.toFixed(2)}, Avg: ${result.avgResponseTime.toFixed(2)}ms`);
      console.log(`   p50: ${result.p50}ms, p95: ${result.p95}ms, p99: ${result.p99}ms`);
    }, 30000);
  });

  describe('Response Time Measurements', () => {
    it('should measure response times for different endpoints', async () => {
      const endpoints = [
        '/SI/Subscribe/Projects',
        '/SI/Subscribe/Clients',
        '/SI/Subscribe/ProductCatalogs',
      ];

      const results: Record<string, LoadTestResult> = {};

      for (const endpoint of endpoints) {
        results[endpoint] = await runConcurrentLoadTest(5, 20, endpoint);
      }

      console.log('\n📊 Response Time by Endpoint:');
      for (const [endpoint, result] of Object.entries(results)) {
        const shortName = endpoint.split('/').pop();
        console.log(`   ${shortName}: avg=${result.avgResponseTime.toFixed(2)}ms, p95=${result.p95}ms`);
        expect(result.errorRate).toBe(0);
        expect(result.avgResponseTime).toBeLessThan(500);
      }
    }, 60000);
  });

  describe('Rate Limiter Behavior Under Load', () => {
    let limiter: RateLimiter;

    beforeEach(() => {
      limiter = new RateLimiter({
        maxRequests: 10,
        windowMs: 1000,
        throwOnLimit: false,
      });
    });

    afterAll(() => {
      limiter?.destroy();
    });

    it('should handle burst requests within rate limit', async () => {
      const startTime = Date.now();
      const promises: Promise<void>[] = [];

      // Send 10 requests at once (at the limit)
      for (let i = 0; i < 10; i++) {
        promises.push(limiter.acquire('burst-test'));
      }

      await Promise.all(promises);
      const duration = Date.now() - startTime;

      // All should complete quickly since they're within the limit
      expect(duration).toBeLessThan(100);
      expect(limiter.getStatus('burst-test').remaining).toBe(0);
    });

    it('should delay requests exceeding rate limit', async () => {
      // Fill up the rate limit
      for (let i = 0; i < 10; i++) {
        await limiter.acquire('delay-test');
      }

      // This request should be delayed
      const startTime = Date.now();
      await limiter.acquire('delay-test');
      const duration = Date.now() - startTime;

      // Should have waited for the window to reset
      expect(duration).toBeGreaterThanOrEqual(900); // ~1 second window
    });

    it('should handle high concurrency with rate limiting', async () => {
      const concurrentLimiter = new RateLimiter({
        maxRequests: 50,
        windowMs: 1000,
        throwOnLimit: false,
      });

      const startTime = Date.now();
      const promises: Promise<void>[] = [];

      // Send 100 requests concurrently (2x the limit)
      for (let i = 0; i < 100; i++) {
        promises.push(concurrentLimiter.acquire('high-concurrency'));
      }

      await Promise.all(promises);
      const duration = Date.now() - startTime;

      // Should take at least 1 second to process all (waiting for window reset)
      expect(duration).toBeGreaterThanOrEqual(900);
      expect(duration).toBeLessThan(3000); // But not too long

      concurrentLimiter.destroy();
    }, 10000);
  });

  describe('Memory Usage Tracking', () => {
    it('should track memory usage during load', async () => {
      const memoryBefore = process.memoryUsage();

      // Run significant load
      const result = await runConcurrentLoadTest(25, 200);

      const memoryAfter = process.memoryUsage();
      const heapDelta = memoryAfter.heapUsed - memoryBefore.heapUsed;
      const rssDelta = memoryAfter.rss - memoryBefore.rss;

      console.log('\n📊 Memory Usage:');
      console.log(`   Heap before: ${formatBytes(memoryBefore.heapUsed)}`);
      console.log(`   Heap after: ${formatBytes(memoryAfter.heapUsed)}`);
      console.log(`   Heap delta: ${formatBytes(heapDelta)}`);
      console.log(`   RSS before: ${formatBytes(memoryBefore.rss)}`);
      console.log(`   RSS after: ${formatBytes(memoryAfter.rss)}`);
      console.log(`   RSS delta: ${formatBytes(rssDelta)}`);

      // Memory growth should be reasonable (< 50MB for 200 requests)
      expect(heapDelta).toBeLessThan(50 * 1024 * 1024);
      expect(result.errorRate).toBe(0);
    }, 60000);

    it('should not have memory leaks with rate limiter', async () => {
      const limiter = new RateLimiter({
        maxRequests: 100,
        windowMs: 500, // Short window for quick cleanup
        throwOnLimit: false,
      });

      const memoryBefore = process.memoryUsage().heapUsed;

      // Simulate many requests with different keys
      for (let batch = 0; batch < 5; batch++) {
        const promises: Promise<void>[] = [];
        for (let i = 0; i < 50; i++) {
          promises.push(limiter.acquire(`key-${batch}-${i}`));
        }
        await Promise.all(promises);
        await new Promise((resolve) => setTimeout(resolve, 600)); // Wait for cleanup
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const memoryAfter = process.memoryUsage().heapUsed;
      const delta = memoryAfter - memoryBefore;

      console.log(`\n📊 Rate Limiter Memory Delta: ${formatBytes(delta)}`);

      // Memory should not grow unbounded
      expect(delta).toBeLessThan(10 * 1024 * 1024); // Less than 10MB growth

      limiter.destroy();
    }, 30000);
  });

  describe('End-to-End Performance with Mock API', () => {
    it('should complete mixed workload efficiently', async () => {
      const operations = [
        { endpoint: '/SI/Subscribe/Projects', method: 'GET' },
        { endpoint: '/SI/Subscribe/Clients', method: 'GET' },
        { endpoint: '/SI/Subscribe/ProductCatalogs', method: 'GET' },
      ];

      const startTime = Date.now();
      const results: { success: boolean; duration: number }[] = [];

      // Run 30 mixed operations
      for (let i = 0; i < 30; i++) {
        const op = operations[i % operations.length];
        const opStart = Date.now();
        try {
          const response = await fetch(`http://localhost:${MOCK_API_PORT}${op.endpoint}`, {
            method: op.method,
            headers: { 'X-DTSI-ApiKey': TEST_API_KEY },
          });
          results.push({
            success: response.ok,
            duration: Date.now() - opStart,
          });
        } catch {
          results.push({ success: false, duration: Date.now() - opStart });
        }
      }

      const totalDuration = Date.now() - startTime;
      const successful = results.filter((r) => r.success).length;
      const avgDuration = results.reduce((a, b) => a + b.duration, 0) / results.length;

      console.log('\n📊 Mixed Workload Results:');
      console.log(`   Total operations: ${results.length}`);
      console.log(`   Successful: ${successful}`);
      console.log(`   Total duration: ${totalDuration}ms`);
      console.log(`   Avg operation time: ${avgDuration.toFixed(2)}ms`);
      console.log(`   Ops/sec: ${(results.length / totalDuration * 1000).toFixed(2)}`);

      expect(successful).toBe(results.length);
      expect(avgDuration).toBeLessThan(200);
    }, 30000);
  });
});

describe('Rate Limiter Stress Test', () => {
  it('should handle extreme burst traffic', async () => {
    const limiter = new RateLimiter({
      maxRequests: 1000,
      windowMs: 5000,
      throwOnLimit: false,
    });

    const startTime = Date.now();
    const promises: Promise<void>[] = [];

    // 500 concurrent requests
    for (let i = 0; i < 500; i++) {
      promises.push(limiter.acquire('extreme-burst'));
    }

    await Promise.all(promises);
    const duration = Date.now() - startTime;

    console.log('\n📊 Extreme Burst Test:');
    console.log(`   500 requests processed in ${duration}ms`);
    console.log(`   Throughput: ${(500 / duration * 1000).toFixed(2)} req/sec`);

    expect(duration).toBeLessThan(5000);

    limiter.destroy();
  }, 10000);

  it('should handle rapid key creation and cleanup', async () => {
    const limiter = new RateLimiter({
      maxRequests: 10,
      windowMs: 200, // Very short window for testing cleanup
      throwOnLimit: false,
    });

    // Create many keys
    for (let i = 0; i < 100; i++) {
      await limiter.acquire(`dynamic-key-${i}`);
    }

    const statusBefore = limiter.getStatus('dynamic-key-0');

    // Wait for cleanup
    await new Promise((resolve) => setTimeout(resolve, 300));

    const statusAfter = limiter.getStatus('dynamic-key-0');

    console.log('\n📊 Cleanup Test:');
    console.log(`   Before: ${statusBefore.remaining} remaining`);
    console.log(`   After: ${statusAfter.remaining} remaining`);

    // After cleanup, should be reset
    expect(statusAfter.remaining).toBe(10);

    limiter.destroy();
  }, 5000);
});
