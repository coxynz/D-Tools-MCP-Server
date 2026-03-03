#!/usr/bin/env node
/**
 * Standalone Load Test Benchmark Script
 *
 * Usage:
 *   node dist/benchmark/load-test.js [options]
 *
 * Options:
 *   --concurrency, -c    Number of concurrent requests (default: 10)
 *   --requests, -r       Total number of requests (default: 100)
 *   --url, -u            Target URL (default: http://localhost:3456)
 *   --endpoint, -e       API endpoint to test (default: /SI/Subscribe/Projects)
 *   --rate-limit         Test with rate limiting enabled (default: true)
 *   --no-rate-limit      Test without rate limiting
 *   --max-rps            Max requests per second for rate limiting (default: 10)
 *   --help, -h           Show this help message
 *
 * Examples:
 *   npm run benchmark
 *   npm run benchmark -- --concurrency 25 --requests 500
 *   npm run benchmark -- --endpoint /SI/Subscribe/Clients
 */

import { spawn, ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Parse command line arguments
interface BenchmarkOptions {
  concurrency: number;
  requests: number;
  url: string;
  endpoint: string;
  rateLimit: boolean;
  maxRps: number;
  apiKey: string;
}

function parseArgs(): BenchmarkOptions {
  const args = process.argv.slice(2);
  const options: BenchmarkOptions = {
    concurrency: 10,
    requests: 100,
    url: process.env.MOCK_API_URL || 'http://localhost:3456',
    endpoint: '/SI/Subscribe/Projects',
    rateLimit: true,
    maxRps: 10,
    apiKey: process.env.MOCK_API_KEY || 'test-api-key',
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--concurrency':
      case '-c':
        options.concurrency = parseInt(args[++i], 10) || 10;
        break;
      case '--requests':
      case '-r':
        options.requests = parseInt(args[++i], 10) || 100;
        break;
      case '--url':
      case '-u':
        options.url = args[++i];
        break;
      case '--endpoint':
      case '-e':
        options.endpoint = args[++i];
        break;
      case '--max-rps':
        options.maxRps = parseInt(args[++i], 10) || 10;
        break;
      case '--rate-limit':
        options.rateLimit = true;
        break;
      case '--no-rate-limit':
        options.rateLimit = false;
        break;
      case '--help':
      case '-h':
        showHelp();
        process.exit(0);
        break;
    }
  }

  return options;
}

function showHelp(): void {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║     D-Tools MCP Load Test Benchmark                        ║
╚════════════════════════════════════════════════════════════╝

Usage: node dist/benchmark/load-test.js [options]

Options:
  --concurrency, -c    Number of concurrent requests (default: 10)
  --requests, -r       Total number of requests (default: 100)
  --url, -u            Target URL (default: http://localhost:3456)
  --endpoint, -e       API endpoint to test (default: /SI/Subscribe/Projects)
  --max-rps            Max requests per second (default: 10)
  --rate-limit         Test with rate limiting enabled (default)
  --no-rate-limit      Test without rate limiting
  --help, -h           Show this help message

Environment Variables:
  MOCK_API_URL         Override default URL
  MOCK_API_KEY         API key for authentication

Examples:
  npm run benchmark
  npm run benchmark -- --concurrency 25 --requests 500
  npm run benchmark -- --endpoint /SI/Subscribe/Clients --requests 200
  npm run benchmark -- --no-rate-limit
`);
}

// Simple standalone rate limiter for benchmark
class SimpleRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private maxTokens: number;
  private refillRate: number; // tokens per ms

  constructor(maxRps: number) {
    this.maxTokens = maxRps;
    this.tokens = maxRps;
    this.lastRefill = Date.now();
    this.refillRate = maxRps / 1000; // tokens per ms
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    const tokensToAdd = elapsed * this.refillRate;
    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }

  async acquire(): Promise<void> {
    this.refill();

    if (this.tokens >= 1) {
      this.tokens--;
      return;
    }

    // Wait for token to be available
    const tokensNeeded = 1 - this.tokens;
    const waitMs = tokensNeeded / this.refillRate;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    this.tokens = 0;
    this.lastRefill = Date.now();
  }
}

// Result tracking
interface BenchmarkResult {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  errorRate: number;
  duration: number;
  requestsPerSecond: number;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  p50: number;
  p75: number;
  p95: number;
  p99: number;
  statusCodes: Map<number, number>;
  errors: string[];
  memoryStart: NodeJS.MemoryUsage;
  memoryEnd: NodeJS.MemoryUsage;
}

// Calculate percentiles
function calculatePercentiles(sortedArray: number[]): { p50: number; p75: number; p95: number; p99: number } {
  const getPercentile = (p: number): number => {
    const index = Math.ceil((p / 100) * sortedArray.length) - 1;
    return sortedArray[Math.max(0, index)] || 0;
  };

  return {
    p50: getPercentile(50),
    p75: getPercentile(75),
    p95: getPercentile(95),
    p99: getPercentile(99),
  };
}

// Format bytes to human readable
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Format duration to human readable
function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

// Run the benchmark
async function runBenchmark(options: BenchmarkOptions): Promise<BenchmarkResult> {
  const results: { success: boolean; duration: number; statusCode?: number; error?: string }[] = [];
  const statusCodes = new Map<number, number>();
  const errors: string[] = [];
  const memoryStart = process.memoryUsage();

  // Create rate limiter if enabled
  const rateLimiter = options.rateLimit ? new SimpleRateLimiter(options.maxRps) : null;

  const makeRequest = async (): Promise<void> => {
    const startTime = Date.now();

    try {
      // Apply rate limiting if enabled
      if (rateLimiter) {
        await rateLimiter.acquire();
      }

      const response = await fetch(`${options.url}${options.endpoint}`, {
        headers: {
          'X-DTSI-ApiKey': options.apiKey,
          'Accept': 'application/json',
        },
      });

      const duration = Date.now() - startTime;
      const statusCode = response.status;

      statusCodes.set(statusCode, (statusCodes.get(statusCode) || 0) + 1);

      results.push({
        success: response.ok,
        duration,
        statusCode,
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : String(error);

      if (!errors.includes(errorMsg) && errors.length < 5) {
        errors.push(errorMsg);
      }

      results.push({
        success: false,
        duration,
        error: errorMsg,
      });
    }
  };

  const startTime = Date.now();

  // Run requests in controlled batches
  const batches = Math.ceil(options.requests / options.concurrency);
  for (let i = 0; i < batches; i++) {
    const batchSize = Math.min(options.concurrency, options.requests - i * options.concurrency);
    const batch = Array.from({ length: batchSize }, () => makeRequest());
    await Promise.all(batch);

    // Progress indicator
    const progress = Math.min(100, Math.round(((i + 1) / batches) * 100));
    process.stdout.write(`\r   Progress: ${progress}% (${Math.min((i + 1) * options.concurrency, options.requests)}/${options.requests})`);
  }

  const duration = Date.now() - startTime;
  const memoryEnd = process.memoryUsage();

  // Calculate statistics
  const successfulResults = results.filter((r) => r.success);
  const failedResults = results.filter((r) => !r.success);
  const responseTimes = results.map((r) => r.duration).sort((a, b) => a - b);

  const percentiles = calculatePercentiles(responseTimes);

  return {
    totalRequests: options.requests,
    successfulRequests: successfulResults.length,
    failedRequests: failedResults.length,
    errorRate: (failedResults.length / options.requests) * 100,
    duration,
    requestsPerSecond: (options.requests / duration) * 1000,
    avgResponseTime: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
    minResponseTime: responseTimes[0] || 0,
    maxResponseTime: responseTimes[responseTimes.length - 1] || 0,
    ...percentiles,
    statusCodes,
    errors,
    memoryStart,
    memoryEnd,
  };
}

// Print results
function printResults(result: BenchmarkResult, options: BenchmarkOptions): void {
  const heapDelta = result.memoryEnd.heapUsed - result.memoryStart.heapUsed;
  const rssDelta = result.memoryEnd.rss - result.memoryStart.rss;

  console.log('\n\n╔════════════════════════════════════════════════════════════╗');
  console.log('║              BENCHMARK RESULTS                             ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║  Configuration                                             ║`);
  console.log(`║    Concurrency:      ${options.concurrency.toString().padEnd(37)} ║`);
  console.log(`║    Total Requests:   ${options.requests.toString().padEnd(37)} ║`);
  console.log(`║    Target URL:       ${options.url.slice(0, 37).padEnd(37)} ║`);
  console.log(`║    Endpoint:         ${options.endpoint.padEnd(37)} ║`);
  console.log(`║    Rate Limiting:    ${(options.rateLimit ? `Enabled (${options.maxRps} RPS)` : 'Disabled').padEnd(37)} ║`);
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║  Summary                                                   ║`);
  console.log(`║    Duration:          ${formatDuration(result.duration).padEnd(36)} ║`);
  console.log(`║    Requests/sec:      ${result.requestsPerSecond.toFixed(2).padEnd(36)} ║`);
  console.log(`║    Successful:        ${result.successfulRequests.toString().padEnd(36)} ║`);
  console.log(`║    Failed:            ${result.failedRequests.toString().padEnd(36)} ║`);
  console.log(`║    Error Rate:        ${(result.errorRate.toFixed(2) + '%').padEnd(36)} ║`);
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║  Response Times                                            ║`);
  console.log(`║    Average:           ${formatDuration(result.avgResponseTime).padEnd(36)} ║`);
  console.log(`║    Minimum:           ${formatDuration(result.minResponseTime).padEnd(36)} ║`);
  console.log(`║    Maximum:           ${formatDuration(result.maxResponseTime).padEnd(36)} ║`);
  console.log('║                                                            ║');
  console.log(`║    p50 (median):      ${formatDuration(result.p50).padEnd(36)} ║`);
  console.log(`║    p75:               ${formatDuration(result.p75).padEnd(36)} ║`);
  console.log(`║    p95:               ${formatDuration(result.p95).padEnd(36)} ║`);
  console.log(`║    p99:               ${formatDuration(result.p99).padEnd(36)} ║`);
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║  Status Codes                                              ║`);
  for (const [code, count] of result.statusCodes.entries()) {
    const percentage = ((count / result.totalRequests) * 100).toFixed(1);
    console.log(`║    ${code}: ${count.toString().padEnd(6)} (${percentage.padStart(5)}%)${''.padEnd(29)} ║`);
  }
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║  Memory Usage                                              ║`);
  console.log(`║    Heap Start:        ${formatBytes(result.memoryStart.heapUsed).padEnd(36)} ║`);
  console.log(`║    Heap End:          ${formatBytes(result.memoryEnd.heapUsed).padEnd(36)} ║`);
  console.log(`║    Heap Delta:        ${formatBytes(heapDelta).padEnd(36)} ║`);
  console.log(`║    RSS Start:         ${formatBytes(result.memoryStart.rss).padEnd(36)} ║`);
  console.log(`║    RSS End:           ${formatBytes(result.memoryEnd.rss).padEnd(36)} ║`);
  console.log(`║    RSS Delta:         ${formatBytes(rssDelta).padEnd(36)} ║`);
  console.log('╚════════════════════════════════════════════════════════════╝');

  if (result.errors.length > 0) {
    console.log('\n⚠️  Errors encountered:');
    result.errors.forEach((err) => console.log(`   - ${err}`));
  }
}

// Start mock server
async function startMockServer(): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const mockServerPath = join(__dirname, '../../mock-api/server.js');
    const server = spawn('node', [mockServerPath], {
      env: { ...process.env, MOCK_API_PORT: '3456' },
      stdio: 'pipe',
    });

    const timeout = setTimeout(() => {
      server.kill();
      reject(new Error('Mock server failed to start within 5 seconds'));
    }, 5000);

    server.stdout?.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Mock D-Tools System Integrator API Server')) {
        clearTimeout(timeout);
        resolve(server);
      }
    });

    server.stderr?.on('data', (data) => {
      // Suppress expected startup output
    });

    server.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

// Check if target server is available
async function checkServer(url: string): Promise<boolean> {
  try {
    const response = await fetch(`${url}/health`, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
}

// Main function
async function main(): Promise<void> {
  console.log('\n🚀 D-Tools MCP Load Test Benchmark\n');

  const options = parseArgs();

  // Validate options
  if (options.concurrency < 1 || options.requests < 1) {
    console.error('❌ Error: concurrency and requests must be positive integers');
    process.exit(1);
  }

  if (options.requests < options.concurrency) {
    console.warn('⚠️  Warning: requests should be >= concurrency for accurate results');
  }

  // Check if server is running, start mock server if targeting localhost
  let mockServer: ChildProcess | null = null;
  const isLocalhost = options.url.includes('localhost') || options.url.includes('127.0.0.1');

  if (isLocalhost) {
    const isRunning = await checkServer(options.url);
    if (!isRunning) {
      console.log('📡 Starting mock API server...');
      try {
        mockServer = await startMockServer();
        // Wait for server to be fully ready
        await new Promise((resolve) => setTimeout(resolve, 1000));
        console.log('✅ Mock server ready\n');
      } catch (error) {
        console.error('❌ Failed to start mock server:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    } else {
      console.log('✅ Server already running\n');
    }
  }

  // Run benchmark
  console.log('⏱️  Running benchmark...');
  console.log(`   Concurrency: ${options.concurrency}`);
  console.log(`   Requests: ${options.requests}`);
  console.log(`   Rate Limiting: ${options.rateLimit ? `Enabled (${options.maxRps} RPS)` : 'Disabled'}`);

  const startTime = Date.now();
  const result = await runBenchmark(options);
  const totalTime = Date.now() - startTime;

  // Print results
  printResults(result, options);

  console.log(`\n✅ Benchmark completed in ${formatDuration(totalTime)}`);

  // Cleanup
  if (mockServer) {
    console.log('\n🛑 Stopping mock server...');
    mockServer.kill('SIGINT');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // Exit with error code if error rate is too high
  if (result.errorRate > 10) {
    console.log('\n❌ Benchmark failed: error rate too high');
    process.exit(1);
  }

  process.exit(0);
}

// Run main
main().catch((error) => {
  console.error('❌ Unexpected error:', error);
  process.exit(1);
});
