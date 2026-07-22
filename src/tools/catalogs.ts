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
    'Retrieve a D-Tools SI product catalog container by its unique ID, paginated via pageNumber/pageSize (default 100/page). The Products array is returned per-page, not in full — use the response TotalProductsCount to know how many pages to fetch. Requesting a large catalog unpaginated can exceed the transport limit.',
    {
      id: z.string().min(1),
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id, pageNumber, pageSize }) => {
      try {
        const catalog = await client.getCatalog(id, {
          pageNumber: pageNumber ?? 1,
          pageSize: pageSize ?? 100,
        });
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
    'Search individual products/SKUs across all D-Tools SI catalogs by keyword. Matches manufacturer, model, part number, category, description, name and tags. Works by paging through every catalog container and filtering client-side (the SI API has no dedicated product-search endpoint). Results are capped (default 5000) — a truncated result is logged. To list catalog containers by name instead, use list_catalogs.',
    {
      searchText: z.string().min(1),
      pageSize: z.coerce.number().int().positive().optional(),
      maxResults: z.coerce.number().int().positive().optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ searchText, pageSize, maxResults }) => {
      try {
        const products = await client.searchProducts({ searchText, pageSize, maxResults });
        return {
          content: [
            { type: 'text', text: JSON.stringify(products, null, 2) },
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