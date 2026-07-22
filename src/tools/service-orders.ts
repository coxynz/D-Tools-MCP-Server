import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client, { describePublishResult } from '../lib/dtools-client.js';
import logger from '../logger.js';
import { formatApiError } from '../lib/errors.js';
import { ServiceOrder } from '../types/dtools.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register service order-related tools with the MCP server.
 *
 * These tools manage service orders in D-Tools SI. Service orders track
 * service-related work, maintenance, and support activities for projects.
 *
 * Available tools:
 * - `get_service_order`: Retrieve a service order by ID
 * - `list_service_orders`: List service orders with filters
 * - `create_service_order`: Create a new service order
 *
 * @param server - The MCP server instance to register tools with
 */
export function registerServiceOrderTools(server: McpServer): void {
  // Get a single service order
  server.tool(
    'get_service_order',
    'Retrieve a D-Tools SI service order by its unique ID.',
    { id: z.string().min(1) },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id }) => {
      try {
        const order = await client.getServiceOrder(id);
        if (!order) {
          return {
            content: [
              { type: 'text', text: `Service order ${id} not found` },
            ],
          };
        }
        return {
          content: [
            { type: 'text', text: JSON.stringify(order, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to fetch service order');
        return {
          content: [
            { type: 'text', text: `Error retrieving service order: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // List service orders
  server.tool(
    'list_service_orders',
    'List D-Tools SI service orders with optional pagination, search text, client filters, and progress status filters.',
    {
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
      clients: z.array(z.string()).optional(),
      progresses: z.array(z.string()).optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async (args) => {
      try {
        const orders = await client.listServiceOrders(args);
        return {
          content: [
            { type: 'text', text: JSON.stringify(orders, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to list service orders');
        return {
          content: [
            { type: 'text', text: `Error listing service orders: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // Create a service order
  server.tool(
    'create_service_order',
    'Create a new service order in D-Tools SI. Requires a name and a client NAME (D-Tools resolves/creates the client by name, like create_project -- the SI API rejects a service order with an empty Client). Optionally accepts project, description, status, due date, and line items.',
    {
      serviceOrder: z.object({
        id: z.string().optional(),
        projectId: z.string().optional(),
        client: z.string().min(1).describe('Client NAME (Required by the SI API -- an empty Client 400s).'),
        clientId: z.string().optional(),
        name: z.string().min(1),
        description: z.string().optional(),
        status: z.string().optional(),
        dueDate: z.string().optional(),
        items: z.array(
          z.object({
            description: z.string().optional(),
            quantity: z.number().optional(),
            unitPrice: z.number().optional(),
          })
        ).optional(),
      }),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ serviceOrder }) => {
      try {
        const newOrder: ServiceOrder = { ...serviceOrder } as ServiceOrder;
        const result = await client.createServiceOrder(newOrder);
        return {
          content: [
            { type: 'text', text: describePublishResult('Service order', newOrder.name, result) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to create service order');
        return {
          content: [
            { type: 'text', text: `Error creating service order: ${formatApiError(err)}` },
          ],
        };
      }
    }
  );
}