#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import logger from './logger.js';
import config from './config.js';
import { registerProjectTools } from './tools/projects.js';
import { registerClientTools } from './tools/clients.js';
import { registerCatalogTools } from './tools/catalogs.js';
import { registerTaskTools } from './tools/tasks.js';
import { registerServiceOrderTools } from './tools/service-orders.js';
import { registerPurchaseOrderTools } from './tools/purchase-orders.js';
import { registerHealthTools } from './tools/health.js';
import { startWebhookServer } from './lib/webhook-server.js';
import { getWebhookHandlers } from './lib/webhook-handlers.js';

/**
 * Entry point for the D‑Tools MCP server.  It initialises the MCP server
 * instance, registers all tools and, if configured, starts a webhook
 * listener.  The server listens on stdin/stdout so that it can be hosted
 * inside applications such as Claude Desktop, following the MCP spec.
 */
async function main(): Promise<void> {
  // Create an MCP server with name and version derived from package.json
  const server = new McpServer({
    name: 'pavs-dtools-mcp',
    version: '1.0.0',
  });

  // Register tool handlers
  registerProjectTools(server);
  registerClientTools(server);
  registerCatalogTools(server);
  registerTaskTools(server);
  registerServiceOrderTools(server);
  registerPurchaseOrderTools(server);
  registerHealthTools(server);

  // Start webhook server if optional configuration is provided
  startWebhookServer({ handlers: getWebhookHandlers() });

  // Connect to the host via stdio.  This starts listening for MCP requests
  // on process.stdin and writing responses to stdout.
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('D‑Tools MCP server started');
}

// Execute the main function and log unhandled errors
main().catch((err) => {
  logger.fatal({ err }, 'Fatal error in MCP server');
  process.exit(1);
});