import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register purchase order-related tools with the MCP server.
 *
 * These tools manage purchase orders in D-Tools SI. Purchase orders track
 * procurement activities, vendor interactions, and equipment purchasing
 * for projects.
 *
 * Available tools:
 * - `get_purchase_order`: Retrieve a purchase order by ID
 * - `list_purchase_orders`: List purchase orders with filters
 *
 * @param server - The MCP server instance to register tools with
 */
export function registerPurchaseOrderTools(server: McpServer): void {
  // Get a purchase order
  server.tool(
    'get_purchase_order',
    z.object({ id: z.string().min(1) }),
    async ({ id }): Promise<ToolResponse> => {
      try {
        const order = await client.getPurchaseOrder(id);
        if (!order) {
          return {
            content: [
              { type: 'text', text: `Purchase order ${id} not found` },
            ],
          };
        }
        return {
          content: [
            { type: 'text', text: JSON.stringify(order, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to fetch purchase order');
        return {
          content: [
            { type: 'text', text: `Error retrieving purchase order: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // List purchase orders
  server.tool(
    'list_purchase_orders',
    z.object({
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
      vendors: z.array(z.string()).optional(),
      statuses: z.array(z.string()).optional(),
    }),
    async (args): Promise<ToolResponse> => {
      try {
        const orders = await client.listPurchaseOrders(args);
        return {
          content: [
            { type: 'text', text: JSON.stringify(orders, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to list purchase orders');
        return {
          content: [
            { type: 'text', text: `Error listing purchase orders: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );
}