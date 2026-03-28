import { describe, it, expect, beforeEach, vi } from 'vitest';

// ---------------------------------------------------------------------------
// vi.hoisted creates variables that are usable inside vi.mock() factory
// functions, which are hoisted to run before any import statements.
// ---------------------------------------------------------------------------
const { mockHttp } = vi.hoisted(() => ({
  mockHttp: {
    get:  vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => mockHttp),
  },
}));

vi.mock('axios-retry', () => {
  // axios-retry's default export is both callable (axiosRetry(instance, opts))
  // AND a namespace with static helpers (axiosRetry.exponentialDelay, etc.).
  const fn = vi.fn();
  (fn as any).exponentialDelay = vi.fn().mockReturnValue(100);
  (fn as any).isNetworkError   = vi.fn().mockReturnValue(false);
  (fn as any).isRetryableError = vi.fn().mockReturnValue(false);
  return { default: fn };
});

import axios from 'axios';
import { DToolsClient } from '../lib/dtools-client.js';

// ---------------------------------------------------------------------------

describe('DToolsClient', () => {
  let dtClient: DToolsClient;

  beforeEach(() => {
    mockHttp.get.mockReset();
    mockHttp.post.mockReset();
    vi.mocked(axios.create).mockClear();
    // Ensure create() continues to return our shared mockHttp object.
    vi.mocked(axios.create).mockReturnValue(mockHttp as any);
    dtClient = new DToolsClient('https://api.test.d-tools.com', 'test-key');
  });

  // -------------------------------------------------------------------------
  // Constructor
  // -------------------------------------------------------------------------

  describe('constructor', () => {
    it('calls axios.create with baseURL, X-DTSI-ApiKey header and 30s timeout', () => {
      expect(vi.mocked(axios.create)).toHaveBeenCalledWith({
        baseURL:  'https://api.test.d-tools.com',
        headers:  { 'X-DTSI-ApiKey': 'test-key' },
        timeout:  30_000,
      });
    });
  });

  // -------------------------------------------------------------------------
  // Projects
  // -------------------------------------------------------------------------

  describe('getProject', () => {
    it('GETs /SI/Subscribe/Projects with { id } param', async () => {
      const fixture = { id: 'p1', name: 'Boardroom Fit-out' };
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getProject('p1');

      expect(mockHttp.get).toHaveBeenCalledOnce();
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Projects',
        { params: { id: 'p1' } },
      );
      expect(result).toEqual(fixture);
    });

    it('includes coNumber param when provided', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: {} });

      await dtClient.getProject('p1', 'CO-42');

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Projects',
        { params: { id: 'p1', coNumber: 'CO-42' } },
      );
    });

    it('omits coNumber param when not provided', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: {} });
      await dtClient.getProject('p2');

      const [, config] = mockHttp.get.mock.calls[0];
      expect(config.params).not.toHaveProperty('coNumber');
    });
  });

  describe('listProjects', () => {
    it('GETs /SI/Subscribe/Projects with pagination params', async () => {
      const fixture = [{ id: 'p1' }, { id: 'p2' }];
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.listProjects({ pageNumber: 2, pageSize: 10 });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Projects',
        { params: { pageNumber: 2, pageSize: 10 } },
      );
      expect(result).toEqual(fixture);
    });

    it('works with no options (sends empty params)', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });
      await dtClient.listProjects();

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Projects',
        { params: {} },
      );
    });
  });

  describe('createProject', () => {
    it('POSTs to /SI/Publish/Projects wrapping project in an array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const project = { id: 'p1', name: 'New Build' } as any;

      await dtClient.createProject(project);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects',
        { projects: [project] },
      );
    });
  });

  describe('updateProject', () => {
    it('POSTs to /SI/Publish/Projects/Update wrapping project in an array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const project = { id: 'p1', name: 'Renamed' } as any;

      await dtClient.updateProject(project);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/Update',
        { projects: [project] },
      );
    });
  });

  describe('archiveProjects', () => {
    it('POSTs to ArchiveProjects when archive=true', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });

      await dtClient.archiveProjects(['p1', 'p2'], true);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/ArchiveProjects',
        { projectIds: ['p1', 'p2'] },
      );
    });

    it('POSTs to UnarchiveProjects when archive=false', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });

      await dtClient.archiveProjects(['p3'], false);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/UnarchiveProjects',
        { projectIds: ['p3'] },
      );
    });

    it('defaults archive to true (no second argument)', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });

      await dtClient.archiveProjects(['p1']);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/ArchiveProjects',
        { projectIds: ['p1'] },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Clients
  // -------------------------------------------------------------------------

  describe('getClient', () => {
    it('POSTs to /SI/Subscribe/Clients/ClientList and returns first element', async () => {
      const fixture = [{ id: 'c1', name: 'Acme Corp' }];
      mockHttp.post.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getClient('c1');

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Subscribe/Clients/ClientList',
        { clientIds: ['c1'] },
      );
      expect(result).toEqual(fixture[0]);
    });

    it('returns undefined when API returns empty array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: [] });

      const result = await dtClient.getClient('missing');

      expect(result).toBeUndefined();
    });

    it('returns undefined when API returns null data', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: null });

      const result = await dtClient.getClient('missing');

      expect(result).toBeUndefined();
    });
  });

  describe('listClients', () => {
    it('GETs /SI/Subscribe/Clients with opts as params', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });

      await dtClient.listClients({ searchText: 'Acme', pageSize: 25 });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Clients',
        { params: { searchText: 'Acme', pageSize: 25 } },
      );
    });
  });

  describe('createClient', () => {
    it('POSTs to /SI/Publish/Clients with clients array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const c = { id: 'c1', name: 'Acme' } as any;

      await dtClient.createClient(c);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Clients',
        { clients: [c] },
      );
    });
  });

  describe('updateClient', () => {
    it('POSTs to /SI/Publish/Clients/Update with clients array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const c = { id: 'c1', name: 'Updated Corp' } as any;

      await dtClient.updateClient(c);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Clients/Update',
        { clients: [c] },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Catalogs
  // -------------------------------------------------------------------------

  describe('getCatalog', () => {
    it('GETs /SI/Subscribe/ProductCatalogs with { id } param', async () => {
      const fixture = { id: 'cat1', name: 'Sony FW-85BZ40H' };
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getCatalog('cat1');

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ProductCatalogs',
        { params: { id: 'cat1' } },
      );
      expect(result).toEqual(fixture);
    });
  });

  describe('searchProducts', () => {
    it('GETs /SI/Subscribe/ProductCatalogs with options as params', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });

      await dtClient.searchProducts({ searchText: 'display', pageSize: 20 });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ProductCatalogs',
        { params: { searchText: 'display', pageSize: 20 } },
      );
    });
  });

  describe('listCatalogs', () => {
    it('delegates to searchProducts (same endpoint, called once)', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });

      await dtClient.listCatalogs({ pageNumber: 1, pageSize: 50 });

      expect(mockHttp.get).toHaveBeenCalledOnce();
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ProductCatalogs',
        { params: { pageNumber: 1, pageSize: 50 } },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Tasks
  // -------------------------------------------------------------------------

  describe('getTask', () => {
    it('GETs /SI/Subscribe/Tasks with { id } param', async () => {
      const fixture = { id: 't1', name: 'Install display' };
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getTask('t1');

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Tasks',
        { params: { id: 't1' } },
      );
      expect(result).toEqual(fixture);
    });
  });

  describe('listTasks', () => {
    it('GETs /SI/Subscribe/Tasks with opts as params', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });

      await dtClient.listTasks({ pageNumber: 1 });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Tasks',
        { params: { pageNumber: 1 } },
      );
    });
  });

  describe('createTask', () => {
    it('POSTs to /SI/Publish/Task with tasks array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const task = { id: 't1', name: 'Cable run' } as any;

      await dtClient.createTask(task);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Task',
        { tasks: [task] },
      );
    });
  });

  describe('updateTask', () => {
    it('POSTs to /SI/Publish/UpdateTask with tasks array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const task = { id: 't1', name: 'Complete' } as any;

      await dtClient.updateTask(task);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/UpdateTask',
        { tasks: [task] },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Service Orders
  // -------------------------------------------------------------------------

  describe('getServiceOrder', () => {
    it('GETs /SI/Subscribe/ServiceOrders with { id } param', async () => {
      const fixture = { id: 'so1', name: 'Warranty call' };
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getServiceOrder('so1');

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ServiceOrders',
        { params: { id: 'so1' } },
      );
      expect(result).toEqual(fixture);
    });
  });

  describe('listServiceOrders', () => {
    it('GETs /SI/Subscribe/ServiceOrders with opts as params', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });

      await dtClient.listServiceOrders({ searchText: 'urgent' });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ServiceOrders',
        { params: { searchText: 'urgent' } },
      );
    });
  });

  describe('createServiceOrder', () => {
    it('POSTs to /SI/Publish/ServiceOrder with serviceOrders array', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });
      const order = { id: 'so1', name: 'Emergency repair' } as any;

      await dtClient.createServiceOrder(order);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/ServiceOrder',
        { serviceOrders: [order] },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Purchase Orders
  // -------------------------------------------------------------------------

  describe('getPurchaseOrder', () => {
    it('GETs /SI/Subscribe/PurchaseOrders with { id } param', async () => {
      const fixture = { id: 'po1', number: 'PO-2024-001' };
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getPurchaseOrder('po1');

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/PurchaseOrders',
        { params: { id: 'po1' } },
      );
      expect(result).toEqual(fixture);
    });
  });

  describe('listPurchaseOrders', () => {
    it('GETs /SI/Subscribe/PurchaseOrders with opts as params', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: [] });

      await dtClient.listPurchaseOrders({ pageSize: 100 });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/PurchaseOrders',
        { params: { pageSize: 100 } },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Error propagation — errors must not be swallowed
  // -------------------------------------------------------------------------

  describe('error propagation', () => {
    it('propagates a 401 Unauthorized error from listProjects', async () => {
      const err = Object.assign(new Error('Request failed with status code 401'), {
        response: { status: 401, data: { message: 'Invalid API key' } },
      });
      mockHttp.get.mockRejectedValueOnce(err);

      await expect(dtClient.listProjects()).rejects.toThrow('401');
    });

    it('propagates a 500 Internal Server Error from listProjects', async () => {
      const err = Object.assign(new Error('Request failed with status code 500'), {
        response: { status: 500, data: {} },
      });
      mockHttp.get.mockRejectedValueOnce(err);

      await expect(dtClient.listProjects()).rejects.toThrow('500');
    });

    it('propagates a network error from createProject', async () => {
      const err = new Error('ECONNREFUSED');
      mockHttp.post.mockRejectedValueOnce(err);

      await expect(dtClient.createProject({ id: 'p1', name: 'X' }))
        .rejects.toThrow('ECONNREFUSED');
    });
  });
});
