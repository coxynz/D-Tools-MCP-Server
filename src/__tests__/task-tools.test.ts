/**
 * Focused integration tests for task-related MCP tools.
 *
 * A real McpServer is wired to a real Client via InMemoryTransport — no network
 * calls, no env vars, no external processes. All D-Tools API calls are
 * intercepted by mocking the dtools-client default export.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerTaskTools } from '../tools/tasks.js';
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
  registerTaskTools(server);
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
// callTool: get_task
// ---------------------------------------------------------------------------

describe('callTool: get_task', () => {
  it('returns task data as JSON when found', async () => {
    const fixture = { id: 't1', name: 'Install display' };
    mc.getTask.mockResolvedValueOnce(fixture);

    const result = await mcpClient.callTool({ name: 'get_task', arguments: { id: 't1' } });

    expect(result.isError).toBeFalsy();
    expect((result as any).content[0].type).toBe('text');
    expect(mc.getTask).toHaveBeenCalledWith('t1');
    const parsed = JSON.parse((result as any).content[0].text);
    expect(parsed).toEqual(fixture);
  });

  it('returns "not found" when task returns undefined', async () => {
    mc.getTask.mockResolvedValueOnce(undefined);

    const result = await mcpClient.callTool({ name: 'get_task', arguments: { id: 'missing' } });

    expect((result as any).content[0].text).toContain('not found');
  });

  it('returns isError:true when id is missing', async () => {
    const result = await mcpClient.callTool({ name: 'get_task', arguments: {} });

    expect(result.isError).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// callTool: list_tasks
// ---------------------------------------------------------------------------

describe('callTool: list_tasks', () => {
  it('passes projectId filter to listTasks', async () => {
    mc.listTasks.mockResolvedValueOnce([]);

    const result = await mcpClient.callTool({
      name: 'list_tasks',
      arguments: { projectId: 'proj-001' },
    });

    expect(mc.listTasks).toHaveBeenCalledWith({ projectId: 'proj-001' });
    expect(result.isError).toBeFalsy();
  });
});

// ---------------------------------------------------------------------------
// callTool: create_task
// ---------------------------------------------------------------------------

describe('callTool: create_task', () => {
  it('calls createTask once and returns success text', async () => {
    mc.createTask.mockResolvedValueOnce({ statusId: 2 });

    const result = await mcpClient.callTool({
      name: 'create_task',
      arguments: { task: { name: 'Cable run', description: 'Install cables', projectId: 'proj-001' } },
    });

    expect(mc.createTask).toHaveBeenCalledOnce();
    expect((result as any).content[0].text).toContain('created successfully');
  });
});

// ---------------------------------------------------------------------------
// callTool: update_task
// ---------------------------------------------------------------------------

describe('callTool: update_task', () => {
  it('calls updateTask once and returns success text', async () => {
    mc.updateTask.mockResolvedValueOnce({ statusId: 2 });

    const result = await mcpClient.callTool({
      name: 'update_task',
      arguments: { task: { id: 't1', name: 'Complete cable run' } },
    });

    expect(mc.updateTask).toHaveBeenCalledOnce();
    expect((result as any).content[0].text).toContain('updated successfully');
  });
});
