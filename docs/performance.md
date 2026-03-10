# Performance Guide for D-Tools MCP Server

This document provides guidance on performance testing, tuning, and monitoring for the D-Tools MCP Server.

## Table of Contents

- [Benchmark Results Template](#benchmark-results-template)
- [Running Performance Tests](#running-performance-tests)
- [Performance Tuning Recommendations](#performance-tuning-recommendations)
- [Rate Limiter Configuration](#rate-limiter-configuration)
- [Monitoring and Metrics](#monitoring-and-metrics)
- [Troubleshooting Performance Issues](#troubleshooting-performance-issues)

---

## Benchmark Results Template

Use this template to record benchmark results for comparison over time.

### Test Environment

```yaml
Date: YYYY-MM-DD
Machine: [e.g., Local Development, CI/CD Runner]
CPU: [e.g., Intel i7-12700H]
RAM: [e.g., 32GB DDR4]
Node.js Version: [e.g., v20.10.0]
Network: [e.g., Localhost, LAN, Internet]
```

### Baseline Benchmark Results

#### 10 Concurrent Requests (50 total)

| Metric | Value | Target |
|--------|-------|--------|
| Requests/sec | ___ | > 10 |
| Avg Response Time | ___ ms | < 100 ms |
| p95 Response Time | ___ ms | < 500 ms |
| p99 Response Time | ___ ms | < 1000 ms |
| Error Rate | ___ % | 0% |
| Memory Growth | ___ MB | < 50 MB |

#### 25 Concurrent Requests (100 total)

| Metric | Value | Target |
|--------|-------|--------|
| Requests/sec | ___ | > 20 |
| Avg Response Time | ___ ms | < 150 ms |
| p95 Response Time | ___ ms | < 800 ms |
| p99 Response Time | ___ ms | < 1500 ms |
| Error Rate | ___ % | < 5% |
| Memory Growth | ___ MB | < 50 MB |

#### 50 Concurrent Requests (150 total)

| Metric | Value | Target |
|--------|-------|--------|
| Requests/sec | ___ | > 30 |
| Avg Response Time | ___ ms | < 200 ms |
| p95 Response Time | ___ ms | < 1000 ms |
| p99 Response Time | ___ ms | < 2000 ms |
| Error Rate | ___ % | < 10% |
| Memory Growth | ___ MB | < 50 MB |

### Comparative Results

#### With Rate Limiting vs Without

| Configuration | RPS | Avg Latency | p95 Latency | Error Rate |
|--------------|-----|-------------|-------------|------------|
| With Rate Limiting | ___ | ___ ms | ___ ms | ___ % |
| Without Rate Limiting | ___ | ___ ms | ___ ms | ___ % |

---

## Running Performance Tests

### Quick Start

```bash
# Run all performance tests
npm run test:perf

# Run standalone benchmark with defaults
npm run benchmark

# Run benchmark against running mock server
npm run benchmark:mock
```

### Performance Test Suite

The performance test suite (`src/__tests__/performance.test.ts`) includes:

- **Concurrent Request Handling**: Tests with 10, 25, and 50 concurrent requests
- **Response Time Measurements**: p50, p95, p99 percentiles
- **Rate Limiter Behavior**: Tests rate limiting under various loads
- **Memory Usage Tracking**: Monitors heap and RSS growth
- **End-to-End Workflows**: Mixed API operations

### Standalone Benchmark

The standalone benchmark script (`src/benchmark/load-test.ts`) provides:

- Configurable concurrency and request count
- Detailed percentile statistics
- Status code distribution
- Memory usage tracking
- Comparison with/without rate limiting

#### Benchmark Options

```bash
# Default (10 concurrent, 100 requests)
npm run benchmark

# High concurrency test
npm run benchmark -- --concurrency 50 --requests 500

# Test specific endpoint
npm run benchmark -- --endpoint /SI/Subscribe/Clients --requests 200

# Compare without rate limiting
npm run benchmark -- --no-rate-limit

# Show help
npm run benchmark -- --help
```

### Environment Variables

```bash
# Target URL for benchmark
export MOCK_API_URL=http://localhost:3456

# API key for authentication
export MOCK_API_KEY=test-api-key
```

---

## Performance Tuning Recommendations

### API Client Configuration

#### Axios Timeout Settings

```typescript
// Default: 30 seconds
const http = axios.create({
  timeout: 30_000, // Adjust based on expected response times
});
```

**Recommendations:**
- Keep default for most operations (30s)
- Increase to 60s for large data exports
- Decrease to 10s for health checks

#### Retry Configuration

```typescript
axiosRetry(http, {
  retries: 3,           // Maximum retry attempts
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return (
      axiosRetry.isNetworkError(error) ||
      axiosRetry.isRetryableError(error) ||
      (error.response && error.response.status >= 500)
    );
  },
});
```

**Recommendations:**
- 3 retries is suitable for most cases
- Use exponential backoff to avoid thundering herd
- Only retry on 5xx errors and network failures

### Concurrency Guidelines

| Use Case | Recommended Concurrency | Notes |
|----------|------------------------|-------|
| Health Checks | 5-10 | Low impact, frequent |
| Data Sync | 10-25 | Batch operations |
| Bulk Import | 25-50 | With rate limiting |
| Real-time Queries | 5-10 | User-facing operations |

### Memory Optimization

1. **Rate Limiter Cleanup**: The rate limiter automatically cleans up expired entries. Ensure your `windowMs` is not excessively long.

2. **Request Context**: Use the request context for tracking, but avoid storing large objects.

3. **Pagination**: Always use pagination for list endpoints:
   ```typescript
   const options = {
     pageNumber: 1,
     pageSize: 50, // Adjust based on memory constraints
   };
   ```

4. **Stream Large Responses**: For very large datasets, consider implementing streaming.

---

## Rate Limiter Configuration

The D-Tools MCP Server uses a token bucket rate limiter to manage API request rates.

### Default Configurations

#### Default Rate Limiter

```typescript
export const defaultRateLimiter = new RateLimiter({
  maxRequests: 100,    // 100 requests
  windowMs: 60000,     // per minute
  throwOnLimit: false, // Wait instead of throwing
});
```

**Use for:**
- Standard API operations
- Background sync tasks
- Moderate traffic applications

#### Burst Rate Limiter

```typescript
export const burstRateLimiter = new RateLimiter({
  maxRequests: 300,    // 300 requests
  windowMs: 60000,     // per minute
  throwOnLimit: true,  // Fail fast when limit reached
});
```

**Use for:**
- High-throughput operations
- Real-time integrations
- Applications that can handle rate limit errors

### Custom Configuration

```typescript
import { RateLimiter } from './lib/rate-limiter.js';

// Conservative (slow and steady)
const conservativeLimiter = new RateLimiter({
  maxRequests: 10,
  windowMs: 60000,
  throwOnLimit: false,
});

// Aggressive (high throughput, fail fast)
const aggressiveLimiter = new RateLimiter({
  maxRequests: 500,
  windowMs: 60000,
  throwOnLimit: true,
});

// Short window (quick recovery)
const shortWindowLimiter = new RateLimiter({
  maxRequests: 5,
  windowMs: 1000,      // 1 second window
  throwOnLimit: false,
});
```

### Rate Limiting Strategies

#### Strategy 1: Wait and Retry (Default)

```typescript
const limiter = new RateLimiter({
  maxRequests: 100,
  windowMs: 60000,
  throwOnLimit: false, // Requests wait when limit exceeded
});
```

- **Pros**: No errors, smooth traffic
- **Cons**: Increased latency during bursts
- **Best for**: Background jobs, non-blocking operations

#### Strategy 2: Fail Fast

```typescript
const limiter = new RateLimiter({
  maxRequests: 100,
  windowMs: 60000,
  throwOnLimit: true,  // Throws error immediately
});
```

- **Pros**: Immediate feedback, predictable
- **Cons**: Requires error handling
- **Best for**: User-facing operations, real-time systems

#### Strategy 3: Key-Based Isolation

```typescript
// Different limits per user/client
await limiter.acquire(`user-${userId}`);
await limiter.acquire(`client-${clientId}`);
```

- Isolates rate limits per key
- Prevents one user from consuming all quota

### Monitoring Rate Limits

```typescript
// Check current status without consuming quota
const status = limiter.getStatus('default');
console.log(status);
// { limit: 100, remaining: 45, resetIn: 34000, windowMs: 60000 }

// Check if request would be allowed
const check = limiter.check('default');
if (check.allowed) {
  await makeRequest();
} else {
  console.log(`Rate limit exceeded, retry after ${check.resetIn}ms`);
}
```

---

## Monitoring and Metrics

### Key Metrics to Track

1. **Request Throughput**: Requests per second
2. **Response Latency**: p50, p95, p99 percentiles
3. **Error Rate**: Percentage of failed requests
4. **Rate Limit Hits**: Number of rate-limited requests
5. **Memory Usage**: Heap and RSS growth
6. **Active Connections**: Concurrent request count

### Logging

The server uses Pino for structured logging. Enable debug logging for detailed metrics:

```bash
export LOG_LEVEL=debug
npm start
```

### Mock API Health Check

```bash
curl http://localhost:3456/health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00Z"
}

This `/health` endpoint is provided by the mock API on `http://localhost:3456/health`.
The main MCP server exposes health information through the `health_check` and `server_status` MCP tools, not an HTTP health endpoint.
```

---

## Troubleshooting Performance Issues

### High Response Times

**Symptoms**: p95 latency > 1 second

**Possible Causes & Solutions**:

1. **Rate Limiter Delays**
   - Check if requests are being delayed
   - Solution: Increase `maxRequests` or use multiple keys

2. **Network Latency**
   - Test against local mock API
   - Solution: Implement caching for frequently accessed data

3. **Large Payloads**
   - Use pagination
   - Solution: Reduce `pageSize` in requests

### High Error Rates

**Symptoms**: Error rate > 5%

**Possible Causes & Solutions**:

1. **Rate Limiting with `throwOnLimit: true`**
   - Check error messages for "Rate limit exceeded"
   - Solution: Implement retry logic or use `throwOnLimit: false`

2. **Server Overload**
   - Reduce concurrency
   - Solution: Implement circuit breaker pattern

3. **Network Issues**
   - Check for timeout errors
   - Solution: Increase timeout or implement retries

### Memory Leaks

**Symptoms**: Memory usage grows unbounded

**Possible Causes & Solutions**:

1. **Rate Limiter Keys**
   - Too many unique keys without cleanup
   - Solution: Use consistent keys or shorter windows

2. **Event Listeners**
   - Unremoved listeners accumulating
   - Solution: Always call `limiter.destroy()` when done

### Throughput Bottlenecks

**Symptoms**: RPS < 10 with low latency

**Possible Causes & Solutions**:

1. **Sequential Processing**
   - Not using concurrent requests
   - Solution: Use `Promise.all()` for batch operations

2. **Rate Limiting**
   - Too restrictive limits
   - Solution: Adjust `maxRequests` and `windowMs`

3. **CPU-Bound Operations**
   - Heavy processing blocking the event loop
   - Solution: Offload to worker threads

---

## Performance Checklist

Before deploying to production:

- [ ] Run performance tests with expected load
- [ ] Verify rate limiter configuration
- [ ] Check memory usage under sustained load
- [ ] Test error handling and recovery
- [ ] Verify timeout settings are appropriate
- [ ] Test with mock API before hitting real endpoints
- [ ] Document any custom configurations
- [ ] Set up monitoring for key metrics

---

## Additional Resources

- [Vitest Benchmarking](https://vitest.dev/guide/features.html#benchmarking)
- [Node.js Performance Best Practices](https://nodejs.org/en/docs/guides/dont-block-the-event-loop/)
- [Axios Documentation](https://axios-http.com/docs/req_config)
