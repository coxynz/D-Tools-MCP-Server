import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import { ToolResponse } from '../types/mcp.js';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { getWebhookHandlers } from '../lib/webhook-handlers.js';
import { defaultRateLimiter } from '../lib/rate-limiter.js';
import { getConfig } from '../config.js';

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
    z.object({}).optional(),
    async (): Promise<ToolResponse> => {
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

      const responseTime = Date.now() - startTime;
      const overallStatus = Object.values(checks).every((c) => c.status === 'ok') ? 'healthy' : 'degraded';

      const healthReport = {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        responseTimeMs: responseTime,
        version: process.env.npm_package_version || '1.0.0',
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
    z.object({}).optional(),
    async (): Promise<ToolResponse> => {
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
