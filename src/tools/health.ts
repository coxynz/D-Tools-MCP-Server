import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import { ToolResponse } from '../types/mcp.js';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { getWebhookHandlers } from '../lib/webhook-handlers.js';
import { defaultRateLimiter } from '../lib/rate-limiter.js';
import { getConfig, getConfigProvenance } from '../config.js';

/**
 * Register health check tools with the MCP server.
 *
 * These tools provide monitoring and diagnostics capabilities for the
 * MCP server and its connections to D-Tools SI.
 *
 * Available tools:
 * - `health_check`: Comprehensive health status of the server and API connection
 * - `server_status`: Quick server status overview
 *
 * @param server - The MCP server instance to register tools with
 */
export function registerHealthTools(server: McpServer): void {
  // Comprehensive health check
  server.tool(
    'health_check',
    'Run a comprehensive health check verifying D-Tools API connectivity, configuration, webhook handler registration, and rate limiter status.',
    async () => {
      const startTime = Date.now();
      const checks: Record<string, { status: 'ok' | 'error'; message?: string }> = {};

      // Check configuration
      try {
        const config = getConfig();
        if (config.DTOOLS_API_KEY && config.DTOOLS_API_URL) {
          checks.config = { status: 'ok' };
        } else {
          checks.config = { status: 'error', message: 'Missing required configuration' };
        }
      } catch (err) {
        checks.config = { status: 'error', message: String(err) };
      }

      // Check API connectivity
      try {
        // Attempt a lightweight API call
        await client.listProjects({ pageSize: 1 });
        checks.api = { status: 'ok' };
      } catch (err: any) {
        logger.warn({ err }, 'Health check API connection failed');
        checks.api = { status: 'error', message: err.message || 'API connection failed' };
      }

      // Check webhook status
      const webhookHandlers = getWebhookHandlers();
      checks.webhooks = {
        status: 'ok',
        message: `${Object.keys(webhookHandlers).length} event handlers registered`,
      };

      // Check rate limiter status
      const rateLimitStatus = defaultRateLimiter.getStatus();
      checks.rateLimiter = {
        status: 'ok',
        message: `${rateLimitStatus.remaining}/${rateLimitStatus.limit} requests remaining`,
      };

      // Build config diagnostics: resolved URL, key fingerprint, provenance map
      let configDiagnostics: Record<string, unknown> | null = null;
      try {
        const cfg = getConfig();
        const provenance = getConfigProvenance();
        const sourceMap: Record<string, string> = {};
        for (const k of provenance.fromHostEnv) sourceMap[k] = 'hostEnv';
        for (const k of provenance.fromDotenv) sourceMap[k] = 'dotenv';

        const rawKey = cfg.DTOOLS_API_KEY || '';
        const fingerprint = rawKey.length > 0
          ? `${rawKey.slice(0, 4)}…(${rawKey.length} chars)`
          : '(not set)';

        configDiagnostics = {
          resolvedApiUrl: cfg.DTOOLS_API_URL,
          apiKeyFingerprint: fingerprint,
          source: sourceMap,
          note: 'Config and HTTP client are cached at first use — restart the server after changing env or .env. Host-provided env always overrides .env.',
        };
      } catch (err: any) {
        configDiagnostics = {
          error: err.message || String(err),
          note: 'Config and HTTP client are cached at first use — restart the server after changing env or .env. Host-provided env always overrides .env.',
        };
      }

      const responseTime = Date.now() - startTime;
      const overallStatus = Object.values(checks).every((c) => c.status === 'ok') ? 'healthy' : 'degraded';

      const healthReport = {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        responseTimeMs: responseTime,
        version: process.env.npm_package_version || '1.0.0',
        config: configDiagnostics,
        checks,
      };

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(healthReport, null, 2),
          },
        ],
      };
    }
  );

  // Quick status check
  server.tool(
    'server_status',
    'Return a quick status snapshot of the MCP server process, including uptime, memory usage, and Node.js version.',
    async () => {
      const status = {
        status: 'running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version,
      };

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(status, null, 2),
          },
        ],
      };
    }
  );
}
