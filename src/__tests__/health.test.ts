/**
 * Focused integration tests for health MCP tools.
 *
 * A real McpServer is wired to a real Client via InMemoryTransport — no
 * network calls, no env vars, no external processes. All dependencies are
 * mocked: the D-Tools API client, webhook handlers, rate limiter, and config.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerHealthTools } from '../tools/health.js';

vi.mock('../logger.js', () => ({
  default: { trace: vi.fn(), debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn() },
}));

vi.mock('../lib/dtools-client.js', () => ({
  default: {
    listProjects: vi.fn(),
  },
  getClient: vi.fn(),
}));

vi.mock('../lib/webhook-handlers.js', () => ({
  getWebhookHandlers: vi.fn(() => ({})),
}));

vi.mock('../lib/rate-limiter.js', () => ({
  defaultRateLimiter: {
    getStatus: vi.fn(() => ({ remaining: 95, limit: 100 })),
  },
}));

vi.mock('../config.js', () => ({
  getConfig: vi.fn(() => ({
    DTOOLS_API_URL: 'http://localhost:3456',
    DTOOLS_API_KEY: 'test-api-key',
  })),
  getConfigProvenance: vi.fn(() => ({
    fromHostEnv: ['DTOOLS_API_URL'],
    fromDotenv: ['DTOOLS_API_KEY'],
  })),
}));

import dtoolsClient from '../lib/dtools-client.js';
import { getWebhookHandlers } from '../lib/webhook-handlers.js';
import { defaultRateLimiter } from '../lib/rate-limiter.js';
import { getConfig, getConfigProvenance } from '../config.js';

const mc = dtoolsClient as Record<string, ReturnType<typeof vi.fn>>;
const mockGetWebhookHandlers = getWebhookHandlers as ReturnType<typeof vi.fn>;
const mockGetStatus = defaultRateLimiter.getStatus as ReturnType<typeof vi.fn>;
const mockGetConfig = getConfig as ReturnType<typeof vi.fn>;

let server: McpServer;
let mcpClient: Client;

beforeEach(async () => {
  // Reset call history without clearing implementations
  mc.listProjects.mockReset();
  mockGetWebhookHandlers.mockReset();
  mockGetStatus.mockReset();
  mockGetConfig.mockReset();

  // Default happy-path stubs
  mc.listProjects.mockResolvedValue([]);
  mockGetWebhookHandlers.mockReturnValue({ 'project.created': vi.fn(), 'project.updated': vi.fn() });
  mockGetStatus.mockReturnValue({ remaining: 95, limit: 100 });
  mockGetConfig.mockReturnValue({ DTOOLS_API_URL: 'http://localhost:3456', DTOOLS_API_KEY: 'test-key' });

  server = new McpServer({ name: 'test-server', version: '1.0.0' });
  registerHealthTools(server);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  mcpClient = new Client({ name: 'test-client', version: '1.0.0' });
  await Promise.all([
    server.connect(serverTransport),
    mcpClient.connect(clientTransport),
  ]);
});

afterEach(async () => {
  await mcpClient.close();
});

// ---------------------------------------------------------------------------
// Tool registration
// ---------------------------------------------------------------------------

describe('registerHealthTools', () => {
  it('registers health_check and server_status tools', async () => {
    const { tools } = await mcpClient.listTools();
    const names = tools.map((t) => t.name);
    expect(names).toContain('health_check');
    expect(names).toContain('server_status');
  });

  it('both tools have non-empty descriptions', async () => {
    const { tools } = await mcpClient.listTools();
    for (const tool of tools) {
      expect(typeof tool.description).toBe('string');
      expect(tool.description!.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// health_check — happy path
// ---------------------------------------------------------------------------

describe('callTool: health_check', () => {
  it('returns status:healthy when API call succeeds', async () => {
    mc.listProjects.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    expect(result.isError).toBeFalsy();
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.status).toBe('healthy');
    expect(data.checks.api.status).toBe('ok');
    expect(data.checks.config.status).toBe('ok');
  });

  it('includes webhook and rate limiter checks', async () => {
    mc.listProjects.mockResolvedValueOnce([]);
    mockGetWebhookHandlers.mockReturnValueOnce({ 'project.created': vi.fn() });
    mockGetStatus.mockReturnValueOnce({ remaining: 80, limit: 100 });

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(data.checks.webhooks.status).toBe('ok');
    expect(data.checks.webhooks.message).toContain('1 event handlers registered');
    expect(data.checks.rateLimiter.status).toBe('ok');
    expect(data.checks.rateLimiter.message).toContain('80/100');
  });

  it('returns status:degraded when API call fails', async () => {
    mc.listProjects.mockRejectedValueOnce(new Error('Connection refused'));

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    expect(result.isError).toBeFalsy();
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.status).toBe('degraded');
    expect(data.checks.api.status).toBe('error');
    expect(data.checks.api.message).toContain('Connection refused');
  });

  it('returns status:degraded when config is missing required fields', async () => {
    mockGetConfig.mockReturnValueOnce({ DTOOLS_API_URL: '', DTOOLS_API_KEY: '' });
    mc.listProjects.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(data.status).toBe('degraded');
    expect(data.checks.config.status).toBe('error');
  });

  it('includes responseTimeMs and timestamp in the report', async () => {
    mc.listProjects.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(typeof data.responseTimeMs).toBe('number');
    expect(data.responseTimeMs).toBeGreaterThanOrEqual(0);
    expect(typeof data.timestamp).toBe('string');
  });

  // -----------------------------------------------------------------------
  // health_check — config diagnostics (A3)
  // -----------------------------------------------------------------------

  it('includes config diagnostics with resolved URL, fingerprint, source map', async () => {
    mc.listProjects.mockResolvedValueOnce([]);
    (getConfigProvenance as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      fromHostEnv: ['DTOOLS_API_URL'],
      fromDotenv: ['DTOOLS_API_KEY'],
    });

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(data.config).toBeDefined();
    expect(data.config.resolvedApiUrl).toBe('http://localhost:3456');
    expect(data.config.apiKeyFingerprint).toBeDefined();
    expect(data.config.source).toEqual({
      DTOOLS_API_URL: 'hostEnv',
      DTOOLS_API_KEY: 'dotenv',
    });
    expect(data.config.note).toContain('restart');
    expect(data.config.note).toContain('Host-provided env always overrides');
  });

  it('key fingerprint never leaks the full key', async () => {
    mc.listProjects.mockResolvedValueOnce([]);
    // getConfig is called twice in health_check (old check + config diagnostics),
    // so use mockReturnValue (not Once) to ensure consistent return for both calls.
    mockGetConfig.mockReturnValue({
      DTOOLS_API_URL: 'http://localhost:3456',
      DTOOLS_API_KEY: 'sk-a-very-long-secret-api-key-for-testing',
    });

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    const fp = data.config.apiKeyFingerprint;
    // Must not contain the full key
    expect(fp).not.toContain('sk-a-very-long-secret-api-key-for-testing');
    // Format: first 4 chars + …(length chars)
    expect(fp).toMatch(/^sk-a…\(\d+ chars\)$/);
  });

  it('key fingerprint shows (not set) when key is empty', async () => {
    mc.listProjects.mockResolvedValueOnce([]);
    mockGetConfig.mockReturnValue({
      DTOOLS_API_URL: 'http://localhost:3456',
      DTOOLS_API_KEY: '',
    });

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(data.config.apiKeyFingerprint).toBe('(not set)');
  });

  it('config diagnostics handles parse errors gracefully', async () => {
    mc.listProjects.mockResolvedValueOnce([]);
    // Need to throw on the FIRST call (config diagnostics section), but the
    // old config check also calls getConfig.  Throw on both calls.
    mockGetConfig.mockImplementation(() => {
      throw new Error('Zod validation exploded');
    });

    const result = await mcpClient.callTool({ name: 'health_check', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(typeof data.config.error).toBe('string');
    expect(data.config.error).toContain('Zod validation exploded');
    expect(typeof data.config.note).toBe('string');
    expect(data.config.note).toContain('restart');
  });
});

// ---------------------------------------------------------------------------
// server_status
// ---------------------------------------------------------------------------

describe('callTool: server_status', () => {
  it('returns status:running with uptime, memory, and nodeVersion', async () => {
    const result = await mcpClient.callTool({ name: 'server_status', arguments: {} });

    expect(result.isError).toBeFalsy();
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.status).toBe('running');
    expect(typeof data.uptime).toBe('number');
    expect(data.uptime).toBeGreaterThanOrEqual(0);
    expect(typeof data.memory).toBe('object');
    expect(typeof data.nodeVersion).toBe('string');
    expect(data.nodeVersion).toMatch(/^v\d+/);
  });

  it('includes a valid ISO timestamp', async () => {
    const result = await mcpClient.callTool({ name: 'server_status', arguments: {} });

    const data = JSON.parse((result.content[0] as any).text);
    expect(typeof data.timestamp).toBe('string');
    expect(new Date(data.timestamp).getTime()).not.toBeNaN();
  });
});
