/**
 * Focused integration tests for client-related MCP tools.
 *
 * A real McpServer is wired to a real Client via InMemoryTransport — no network
 * calls, no env vars, no external processes. All D-Tools API calls are
 * intercepted by mocking the dtools-client default export.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerClientTools } from '../tools/clients.js';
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
  describePublishResult: (entityLabel: string, name: string, result: any, action: string = 'created') =>
    result?.statusId === 2 ? `${entityLabel} ${name} ${action} successfully` : `${entityLabel} ${name} pending`,
}));

const mc = dtoolsClient as Record<string, ReturnType<typeof vi.fn>>;

let server: McpServer;
let mcpClient: Client;

beforeEach(async () => {
  for (const fn of Object.values(mc)) {
    fn.mockReset();
  }
  server = new McpServer({ name: 'test-server', version: '1.0.0' });
  registerClientTools(server);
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
// callTool: get_client
// ---------------------------------------------------------------------------

describe('callTool: get_client', () => {
  it('returns client data as JSON when found', async () => {
    mc.getClient.mockResolvedValueOnce({ id: 'c1', name: 'Acme Corp' });

    const result = await mcpClient.callTool({ name: 'get_client', arguments: { id: 'c1' } });

    expect(result.isError).toBeFalsy();
    expect((result as any).content[0].type).toBe('text');
    expect(mc.getClient).toHaveBeenCalledWith('c1');
    const parsed = JSON.parse((result as any).content[0].text);
    expect(parsed).toEqual({ id: 'c1', name: 'Acme Corp' });
  });

  it('returns "not found" when client returns undefined', async () => {
    mc.getClient.mockResolvedValueOnce(undefined);

    const result = await mcpClient.callTool({ name: 'get_client', arguments: { id: 'missing' } });

    expect((result as any).content[0].text).toContain('not found');
  });

  it('returns isError:true when id is missing', async () => {
    const result = await mcpClient.callTool({ name: 'get_client', arguments: {} });

    expect(result.isError).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// callTool: list_clients
// ---------------------------------------------------------------------------

describe('callTool: list_clients', () => {
  it('passes searchText to listClients', async () => {
    mc.listClients.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({ name: 'list_clients', arguments: { searchText: 'Acme' } });

    expect(mc.listClients).toHaveBeenCalledWith({ searchText: 'Acme' });
    expect(result.isError).toBeFalsy();
  });
});

// ---------------------------------------------------------------------------
// callTool: create_client
// ---------------------------------------------------------------------------

describe('callTool: create_client', () => {
  it('calls createClient once and returns success text', async () => {
    mc.createClient.mockResolvedValueOnce({ statusId: 2 });

    const result = await mcpClient.callTool({
      name: 'create_client',
      arguments: { client: { name: 'New Corp', email: 'a@b.com' } },
    });

    expect(mc.createClient).toHaveBeenCalledOnce();
    expect((result as any).content[0].text).toContain('created successfully');
  });
});

// ---------------------------------------------------------------------------
// callTool: update_client
// ---------------------------------------------------------------------------

describe('callTool: update_client', () => {
  it('calls updateClient once and returns success text', async () => {
    mc.updateClient.mockResolvedValueOnce({ statusId: 2 });

    const result = await mcpClient.callTool({
      name: 'update_client',
      arguments: { client: { id: 'c1', name: 'Updated Corp' } },
    });

    expect(mc.updateClient).toHaveBeenCalledOnce();
    expect((result as any).content[0].text).toContain('updated successfully');
  });
});
