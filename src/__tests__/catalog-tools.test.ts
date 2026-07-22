/**
 * Focused integration tests for catalog-related MCP tools.
 *
 * A real McpServer is wired to a real Client via InMemoryTransport — no network
 * calls, no env vars, no external processes. All D-Tools API calls are
 * intercepted by mocking the dtools-client default export.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerCatalogTools } from '../tools/catalogs.js';
import dtoolsClient from '../lib/dtools-client.js';

vi.mock('../lib/dtools-client.js', () => ({
  default: {
    getProject:         vi.fn(),
    listProjects:       vi.fn(),
    createProject:      vi.fn(),
    updateProject:      vi.fn(),
    archiveProjects:    vi.fn(),
    getClient:          vi.fn(),
    listClients:        vi.fn(),
    createClient:       vi.fn(),
    updateClient:       vi.fn(),
    getCatalog:         vi.fn(),
    searchProducts:     vi.fn(),
    listCatalogs:       vi.fn(),
    getTask:            vi.fn(),
    listTasks:          vi.fn(),
    createTask:         vi.fn(),
    updateTask:         vi.fn(),
    getServiceOrder:    vi.fn(),
    listServiceOrders:  vi.fn(),
    createServiceOrder: vi.fn(),
    getPurchaseOrder:   vi.fn(),
    listPurchaseOrders: vi.fn(),
  },
  getClient: vi.fn(),
}));

const mc = dtoolsClient as Record<string, ReturnType<typeof vi.fn>>;

let server: McpServer;
let mcpClient: Client;

beforeEach(async () => {
  for (const fn of Object.values(mc)) {
    fn.mockReset();
  }
  server = new McpServer({ name: 'test-server', version: '1.0.0' });
  registerCatalogTools(server);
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
// callTool: get_catalog
// ---------------------------------------------------------------------------

describe('callTool: get_catalog', () => {
  it('returns catalog entry as JSON when found', async () => {
    const fixture = { id: 'cat1', name: 'Sony FW-85BZ40H' };
    mc.getCatalog.mockResolvedValueOnce(fixture);

    const result = await mcpClient.callTool({ name: 'get_catalog', arguments: { id: 'cat1' } });

    expect(result.isError).toBeFalsy();
    expect((result as any).content[0].type).toBe('text');
    expect(mc.getCatalog).toHaveBeenCalledWith('cat1', { pageNumber: 1, pageSize: 100 });
    const parsed = JSON.parse((result as any).content[0].text);
    expect(parsed).toEqual(fixture);
  });

  it('returns "not found" when catalog returns undefined/null', async () => {
    mc.getCatalog.mockResolvedValueOnce(null);

    const result = await mcpClient.callTool({ name: 'get_catalog', arguments: { id: 'missing' } });

    expect((result as any).content[0].text).toContain('not found');
  });
});

// ---------------------------------------------------------------------------
// callTool: search_products
// ---------------------------------------------------------------------------

describe('callTool: search_products', () => {
  it('passes searchText/pageSize/maxResults to searchProducts', async () => {
    mc.searchProducts.mockResolvedValueOnce([{ id: 'p1' }]);

    const result = await mcpClient.callTool({
      name: 'search_products',
      arguments: { searchText: 'display', pageSize: 10 },
    });

    expect(mc.searchProducts).toHaveBeenCalledWith({ searchText: 'display', pageSize: 10, maxResults: undefined });
    expect(result.isError).toBeFalsy();
  });
});

// ---------------------------------------------------------------------------
// callTool: list_catalogs
// ---------------------------------------------------------------------------

describe('callTool: list_catalogs', () => {
  it('calls listCatalogs with pagination', async () => {
    mc.listCatalogs.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({
      name: 'list_catalogs',
      arguments: { pageNumber: 1, pageSize: 50 },
    });

    expect(mc.listCatalogs).toHaveBeenCalledOnce();
    expect((result as any).content[0].type).toBe('text');
  });
});
