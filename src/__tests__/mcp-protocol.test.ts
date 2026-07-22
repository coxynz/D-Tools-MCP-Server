/**
 * MCP protocol integration tests.
 *
 * A real McpServer is wired to a real Client via InMemoryTransport — no network
 * calls, no env vars, no external processes.  All D-Tools API calls are
 * intercepted by mocking the dtools-client default export so the Proxy is
 * never instantiated.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { registerProjectTools } from '../tools/projects.js';
import { registerClientTools } from '../tools/clients.js';
import { registerCatalogTools } from '../tools/catalogs.js';
import { registerTaskTools } from '../tools/tasks.js';
import { registerServiceOrderTools } from '../tools/service-orders.js';
import { registerPurchaseOrderTools } from '../tools/purchase-orders.js';
import { registerHealthTools } from '../tools/health.js';

// ---------------------------------------------------------------------------
// Replace the dtools-client default export (a Proxy) with a plain stub object
// so no axios instance is ever created and no HTTP is attempted.
// ---------------------------------------------------------------------------
vi.mock('../lib/dtools-client.js', () => ({
  default: {
    getProject:         vi.fn(),
    getProjectNormalized: vi.fn(),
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
  // Singleton accessor also mocked so any direct import of getClient() works
  getClient: vi.fn(),
}));

import dtoolsClient from '../lib/dtools-client.js';
// Cast so vi.mocked() inference is clean
const mc = dtoolsClient as Record<string, ReturnType<typeof vi.fn>>;

// ---------------------------------------------------------------------------

const ALL_TOOL_NAMES = [
  'get_project', 'list_projects', 'create_project', 'update_project',
  'archive_project', 'analyze_project_profitability', 'get_equipment_summary',
  'get_client', 'list_clients', 'create_client', 'update_client',
  'get_catalog', 'search_products', 'list_catalogs',
  'get_task', 'list_tasks', 'create_task', 'update_task',
  'get_service_order', 'list_service_orders', 'create_service_order',
  'get_purchase_order', 'list_purchase_orders',
];

let server: McpServer;
let mcpClient: Client;

beforeEach(async () => {
  // Reset every stub so no cross-test state leaks
  for (const fn of Object.values(mc)) {
    fn.mockReset();
  }

  // Fresh server per test — reusing an instance would double-register tools
  server = new McpServer({ name: 'dtools-mcp-test', version: '1.0.0' });
  registerProjectTools(server);
  registerClientTools(server);
  registerCatalogTools(server);
  registerTaskTools(server);
  registerServiceOrderTools(server);
  registerPurchaseOrderTools(server);
  registerHealthTools(server);

  // InMemoryTransport.createLinkedPair() returns [clientTransport, serverTransport]
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  mcpClient = new Client({ name: 'test-client', version: '1.0.0' });

  // Both sides must connect concurrently: the MCP handshake requires each end
  // to receive the other's initialize message simultaneously.
  await Promise.all([
    server.connect(serverTransport),
    mcpClient.connect(clientTransport),
  ]);
});

afterEach(async () => {
  await mcpClient.close();
});

// ---------------------------------------------------------------------------
// listTools
// ---------------------------------------------------------------------------

describe('listTools', () => {
  it('returns all 23 expected tool names', async () => {
    const { tools } = await mcpClient.listTools();
    const names = tools.map((t) => t.name);

    for (const expected of ALL_TOOL_NAMES) {
      expect(names).toContain(expected);
    }
  });

  it('every tool has a non-empty name, non-empty description, and an inputSchema object', async () => {
    const { tools } = await mcpClient.listTools();

    for (const tool of tools) {
      expect(typeof tool.name).toBe('string');
      expect(tool.name.length).toBeGreaterThan(0);
      // description is declared on these tools
      expect(typeof tool.description).toBe('string');
      expect(tool.description!.length).toBeGreaterThan(0);
      expect(tool.inputSchema).toBeDefined();
      expect(typeof tool.inputSchema).toBe('object');
    }
  });
});

// ---------------------------------------------------------------------------
// callTool: list_projects
// ---------------------------------------------------------------------------

describe('callTool: list_projects', () => {
  it('returns content array with at least one text item', async () => {
    mc.listProjects.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({ name: 'list_projects', arguments: {} });

    expect(result.content).toBeDefined();
    expect(Array.isArray(result.content)).toBe(true);
    expect(result.content.length).toBeGreaterThanOrEqual(1);
    expect((result.content[0] as any).type).toBe('text');
  });

  it('passes pagination arguments through to listProjects', async () => {
    mc.listProjects.mockResolvedValueOnce([{ id: 'p1', name: 'Test' }]);

    const result = await mcpClient.callTool({
      name: 'list_projects',
      arguments: { pageNumber: 2, pageSize: 25 },
    });

    expect(mc.listProjects).toHaveBeenCalledWith({ pageNumber: 2, pageSize: 25 });
    expect(result.isError).toBeFalsy();
    expect((result.content[0] as any).type).toBe('text');
  });
});

// ---------------------------------------------------------------------------
// callTool: get_project
// ---------------------------------------------------------------------------

describe('callTool: get_project', () => {
  it('returns project data serialised as JSON in text content', async () => {
    const fixture = { id: 'proj-001', name: 'Boardroom AV', status: 'InProgress' };
    mc.getProject.mockResolvedValueOnce(fixture);

    const result = await mcpClient.callTool({
      name: 'get_project',
      arguments: { id: 'proj-001' },
    });

    expect(result.isError).toBeFalsy();
    expect(result.content.length).toBeGreaterThanOrEqual(1);
    expect((result.content[0] as any).type).toBe('text');
    // Verify the mock was invoked and the fixture data round-trips through JSON
    expect(mc.getProject).toHaveBeenCalledOnce();
    expect(mc.getProject).toHaveBeenCalledWith('proj-001', undefined);
    const parsed = JSON.parse((result.content[0] as any).text);
    expect(parsed).toEqual(fixture);
  });

  it('returns error text (not a crash) when the client throws', async () => {
    mc.getProject.mockRejectedValueOnce(new Error('API unavailable'));

    const result = await mcpClient.callTool({
      name: 'get_project',
      arguments: { id: 'proj-001' },
    });

    expect((result.content[0] as any).text).toContain('API unavailable');
  });
});

// ---------------------------------------------------------------------------
// callTool: analyze_project_profitability
// ---------------------------------------------------------------------------

describe('callTool: analyze_project_profitability', () => {
  it('returns correct totalCost, totalRevenue, totalProfit and grossMargin', async () => {
    mc.getProjectNormalized.mockResolvedValueOnce({
      id: 'proj-001',
      name: 'Test Project',
      items: [
        { id: 'i1', productId: 'SKU-A', cost: 100, price: 150, quantity: 2 },
        { id: 'i2', productId: 'SKU-B', cost: 50,  price: 80,  quantity: 1 },
      ],
    });

    const result = await mcpClient.callTool({
      name: 'analyze_project_profitability',
      arguments: { id: 'proj-001' },
    });

    expect(result.isError).toBeFalsy();
    expect(mc.getProjectNormalized).toHaveBeenCalledWith('proj-001');
    const data = JSON.parse((result.content[0] as any).text);

    // Item A: cost=200, revenue=300  |  Item B: cost=50, revenue=80
    expect(data.totalCost).toBe(250);
    expect(data.totalRevenue).toBe(380);
    expect(data.totalProfit).toBe(130);
    expect(data.grossMargin).toBeCloseTo(130 / 380, 8);
  });
});

// ---------------------------------------------------------------------------
// callTool: get_equipment_summary
// ---------------------------------------------------------------------------

describe('callTool: get_equipment_summary', () => {
  it('groups items by category and returns correct aggregates', async () => {
    mc.getProjectNormalized.mockResolvedValueOnce({
      id: 'proj-001',
      name: 'AV Fit-out',
      items: [
        { id: 'i1', productId: 'SKU-D1', category: 'Displays', quantity: 2, cost: 3000 },
        { id: 'i2', productId: 'SKU-D2', category: 'Displays', quantity: 1, cost: 2500 },
        { id: 'i3', productId: 'SKU-A1', category: 'Audio',    quantity: 4, cost: 800  },
      ],
    });

    const result = await mcpClient.callTool({
      name: 'get_equipment_summary',
      arguments: { id: 'proj-001' },
    });

    expect(result.isError).toBeFalsy();
    expect(mc.getProjectNormalized).toHaveBeenCalledWith('proj-001');
    const data = JSON.parse((result.content[0] as any).text);

    expect(data['Displays'].quantity).toBe(3);         // 2 + 1
    expect(data['Displays'].totalCost).toBe(8500);     // 2*3000 + 1*2500
    expect(data['Audio'].quantity).toBe(4);
    expect(data['Audio'].totalCost).toBe(3200);        // 4*800
  });

  it('falls back to productId as the grouping key when category is absent', async () => {
    mc.getProjectNormalized.mockResolvedValueOnce({
      id: 'proj-002',
      name: 'Minimal',
      items: [
        { id: 'i1', productId: 'SKU-X99', quantity: 3, cost: 100 },
      ],
    });

    const result = await mcpClient.callTool({
      name: 'get_equipment_summary',
      arguments: { id: 'proj-002' },
    });

    const data = JSON.parse((result.content[0] as any).text);
    expect(data['SKU-X99']).toBeDefined();
    expect(data['SKU-X99'].quantity).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Error-handling: missing required input field
// ---------------------------------------------------------------------------

describe('callTool: invalid/missing arguments', () => {
  it('get_project with missing id returns isError:true (Zod validates now)', async () => {
    const result = await mcpClient.callTool({ name: 'get_project', arguments: {} });
    expect(result.isError).toBe(true);

    // Server remains fully operational after the validation error
    const { tools } = await mcpClient.listTools();
    expect(tools.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Unknown tool name
// ---------------------------------------------------------------------------

describe('callTool: unknown tool', () => {
  it('returns isError:true for a tool name that does not exist', async () => {
    const result = await mcpClient.callTool({
      name: 'does_not_exist_at_all',
      arguments: {},
    });

    expect(result.isError).toBe(true);
    expect(typeof (result.content[0] as any).text).toBe('string');
  });
});
