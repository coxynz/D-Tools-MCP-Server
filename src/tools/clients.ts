import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { Client } from '../types/dtools.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register client-related tools with the MCP server.
 *
 * These tools provide complete CRUD operations for managing clients in D-Tools SI.
 * Clients represent the end customers and their contact information for projects.
 *
 * Available tools:
 * - `get_client`: Retrieve a single client by ID
 * - `list_clients`: List all clients with pagination and search
 * - `create_client`: Create a new client record
 * - `update_client`: Update existing client information
 *
 * @param server - The MCP server instance to register tools with
 */
export function registerClientTools(server: McpServer): void {
  // Retrieve a single client
  server.tool(
    'get_client',
    z.object({ id: z.string().min(1) }),
    async ({ id }): Promise<ToolResponse> => {
      try {
        const clientRec = await client.getClient(id);
        if (!clientRec) {
          return {
            content: [
              { type: 'text', text: `Client ${id} not found` },
            ],
          };
        }
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(clientRec, null, 2),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to fetch client');
        return {
          content: [
            {
              type: 'text',
              text: `Error retrieving client: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // List clients with optional pagination and search
  server.tool(
    'list_clients',
    z.object({
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
    }),
    async (args): Promise<ToolResponse> => {
      try {
        const clients = await client.listClients(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(clients, null, 2),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to list clients');
        return {
          content: [
            {
              type: 'text',
              text: `Error listing clients: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // Create a new client
  server.tool(
    'create_client',
    z.object({
      client: z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        company: z.string().optional(),
        address: z.string().optional(),
      }),
    }),
    async ({ client: cli }): Promise<ToolResponse> => {
      try {
        const newClient: Client = {
          id: cli.id || Date.now().toString(),
          ...cli,
        };
        await client.createClient(newClient);
        return {
          content: [
            {
              type: 'text',
              text: `Client ${newClient.name} created successfully`,
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to create client');
        return {
          content: [
            {
              type: 'text',
              text: `Error creating client: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // Update an existing client
  server.tool(
    'update_client',
    z.object({
      client: z.object({
        id: z.string().min(1),
        name: z.string().optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        company: z.string().optional(),
        address: z.string().optional(),
      }),
    }),
    async ({ client: cli }): Promise<ToolResponse> => {
      try {
        await client.updateClient(cli as Client);
        return {
          content: [
            { type: 'text', text: `Client ${cli.id} updated successfully` },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to update client');
        return {
          content: [
            {
              type: 'text',
              text: `Error updating client: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );
}