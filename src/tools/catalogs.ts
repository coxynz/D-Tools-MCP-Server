import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register catalog-related tools with the MCP server.
 *
 * These tools enable searching and retrieving product catalog entries from
 * D-Tools SI. The catalog contains product information including pricing,
 * manufacturers, and specifications.
 *
 * Available tools:
 * - `get_catalog`: Retrieve a specific catalog entry by ID
 * - `search_products`: Search products by keyword or filters
 * - `list_catalogs`: List all available catalogs with pagination
 *
 * @param server - The MCP server instance to register tools with
 */
export function registerCatalogTools(server: McpServer): void {
  // Get a single catalog
  server.tool(
    'get_catalog',
    'Retrieve a D-Tools SI product catalog entry by its unique ID.',
    { id: z.string().min(1) },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id }) => {
      try {
        const catalog = await client.getCatalog(id);
        if (!catalog) {
          return {
            content: [
              { type: 'text', text: `Catalog ${id} not found` },
            ],
          };
        }
        return {
          content: [
            { type: 'text', text: JSON.stringify(catalog, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to fetch catalog');
        return {
          content: [
            { type: 'text', text: `Error retrieving catalog: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // Search for products in the catalog
  server.tool(
    'search_products',
    'Search the D-Tools SI product catalog by keyword. Returns matching entries with pricing, manufacturer, and specification data.',
    {
      searchText: z.string().min(1),
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ searchText, pageNumber, pageSize }) => {
      try {
        const catalogs = await client.searchProducts({ searchText, pageNumber, pageSize });
        return {
          content: [
            { type: 'text', text: JSON.stringify(catalogs, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to search products');
        return {
          content: [
            { type: 'text', text: `Error searching products: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // List catalogs
  server.tool(
    'list_catalogs',
    'List D-Tools SI product catalog entries with optional pagination and search text filtering.',
    {
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      searchText: z.string().optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async (args) => {
      try {
        const catalogs = await client.listCatalogs(args);
        return {
          content: [
            { type: 'text', text: JSON.stringify(catalogs, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to list catalogs');
        return {
          content: [
            {
              type: 'text',
              text: `Error listing catalogs: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );
}