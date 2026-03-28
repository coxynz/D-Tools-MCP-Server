/**
 * Focused integration tests for purchase-order-related MCP tools.
 *
 * A real McpServer is wired to a real Client via InMemoryTransport — no network
 * calls, no env vars, no external processes. All D-Tools API calls are
 * intercepted by mocking the dtools-client default export.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerPurchaseOrderTools } from '../tools/purchase-orders.js';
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
  registerPurchaseOrderTools(server);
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
// callTool: get_purchase_order
// ---------------------------------------------------------------------------

describe('callTool: get_purchase_order', () => {
  it('returns purchase order as JSON when found', async () => {
    const fixture = { id: 'po1', number: 'PO-2024-001' };
    mc.getPurchaseOrder.mockResolvedValueOnce(fixture);

    const result = await mcpClient.callTool({ name: 'get_purchase_order', arguments: { id: 'po1' } });

    expect(result.isError).toBeFalsy();
    expect((result as any).content[0].type).toBe('text');
    expect(mc.getPurchaseOrder).toHaveBeenCalledWith('po1');
    const parsed = JSON.parse((result as any).content[0].text);
    expect(parsed).toEqual(fixture);
  });

  it('returns "not found" when purchase order returns undefined', async () => {
    mc.getPurchaseOrder.mockResolvedValueOnce(undefined);

    const result = await mcpClient.callTool({ name: 'get_purchase_order', arguments: { id: 'missing' } });

    expect((result as any).content[0].text).toContain('not found');
  });

  it('returns isError:true when id is missing', async () => {
    const result = await mcpClient.callTool({ name: 'get_purchase_order', arguments: {} });

    expect(result.isError).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// callTool: list_purchase_orders
// ---------------------------------------------------------------------------

describe('callTool: list_purchase_orders', () => {
  it('passes vendors and statuses filters to listPurchaseOrders', async () => {
    mc.listPurchaseOrders.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({
      name: 'list_purchase_orders',
      arguments: { vendors: ['Acme'], statuses: ['open'] },
    });

    expect(mc.listPurchaseOrders).toHaveBeenCalledWith({ vendors: ['Acme'], statuses: ['open'] });
    expect(result.isError).toBeFalsy();
  });
});
