import { describe, it, expect, beforeEach, vi } from 'vitest';

// ---------------------------------------------------------------------------
// vi.hoisted creates variables that are usable inside vi.mock() factory
// functions, which are hoisted to run before any import statements.
// ---------------------------------------------------------------------------
const { mockHttp } = vi.hoisted(() => ({
  mockHttp: {
    get:  vi.fn(),
    post: vi.fn(),
    interceptors: {
      response: { use: vi.fn() },
    },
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
    it('publishes a flat, PascalCased project body (Id preserved, Client name, empty Locations) then polls until imported', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm3' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const project = { id: 'p1', name: 'New Build', client: 'Acme' } as any;

      vi.useFakeTimers();
      const pending = dtClient.createProject(project);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects',
        { Id: 'p1', Name: 'New Build', Client: 'Acme', Locations: [] },
      );
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Message/PublishedMessageStatus',
        { params: { messageId: 'm3' } },
      );
    });

    it('drops clientId (not accepted on create) and does not send a Client key when none given', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm3b' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const project = { id: 'p2', name: 'No Client', clientId: 'should-be-dropped' } as any;

      vi.useFakeTimers();
      const pending = dtClient.createProject(project);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects',
        { Id: 'p2', Name: 'No Client', Locations: [] },
      );
    });
  });

  describe('updateProject', () => {
    it('merges the existing record (Name/Client) then re-publishes by Id to /SI/Publish/Projects, omitting Locations', async () => {
      // getProject (Subscribe read) -> existing record with Required fields
      mockHttp.get.mockResolvedValueOnce({
        data: { Id: 'p1', Name: 'Old Name', Client: 'Acme' },
      });
      // publish -> MessageId, then poll -> imported
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'mUP' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const project = { id: 'p1', name: 'Renamed' } as any;

      vi.useFakeTimers();
      const pending = dtClient.updateProject(project);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/Projects',
        { params: { id: 'p1' } },
      );
      // Client merged from the existing record; no Locations key sent (preserved).
      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects',
        { Id: 'p1', Name: 'Renamed', Client: 'Acme' },
      );
    });

    it('throws a clear error (no silent 400) when Client cannot be resolved', async () => {
      // Existing record has no Client and caller supplies none -> Client is
      // Required on /Publish/Projects, so fail fast rather than emit empty Client.
      mockHttp.get.mockResolvedValueOnce({ data: { Id: 'p1', Name: 'X' } });

      await expect(
        dtClient.updateProject({ id: 'p1', name: 'Renamed' } as any)
      ).rejects.toThrow(/Client is Required/);
      // Must not have attempted the publish.
      expect(mockHttp.post).not.toHaveBeenCalled();
    });
  });

  describe('addProjectItems', () => {
    it('wraps items as NewProjectItems on /SI/Publish/Projects/Update then polls', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'mBOM' } });
      // item imports stay pending across the whole poll window
      mockHttp.get.mockResolvedValue({ data: { StatusId: 1 } });

      vi.useFakeTimers();
      const pending = dtClient.addProjectItems('p1', [
        { componentId: 'comp-1', quantity: 2, locationId: '2', description: 'Display', id: 'item-1' },
      ]);
      // item imports frequently stay pending -> exhaust the poll window
      await vi.advanceTimersByTimeAsync(2000 * 15);
      const result = await pending;
      vi.useRealTimers();

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/Update',
        {
          ProjectId: 'p1',
          NewProjectItems: [
            { Id: 'item-1', TypeId: 1, ComponentId: 'comp-1', Quantity: 2, LocationId: '2', Description: 'Display' },
          ],
        },
      );
      // still-pending is reported, not thrown
      expect(result).toEqual({ messageId: 'mBOM', statusId: 1 });
    });
  });

  describe('archiveProjects', () => {
    it('POSTs to ArchiveProjects when archive=true', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });

      await dtClient.archiveProjects(['p1', 'p2'], true);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/ArchiveProjects',
        ['p1', 'p2'],
      );
    });

    it('POSTs to UnarchiveProjects when archive=false', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });

      await dtClient.archiveProjects(['p3'], false);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/UnarchiveProjects',
        ['p3'],
      );
    });

    it('defaults archive to true (no second argument)', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: {} });

      await dtClient.archiveProjects(['p1']);

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Projects/ArchiveProjects',
        ['p1'],
      );
    });
  });

  // -------------------------------------------------------------------------
  // Clients
  // -------------------------------------------------------------------------

  describe('getClient', () => {
    it('POSTs a bare id array to /SI/Subscribe/Clients/ClientList and returns first element', async () => {
      const fixture = [{ id: 'c1', name: 'Acme Corp' }];
      mockHttp.post.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getClient('c1');

      // Live SI requires a BARE array body (`["c1"]`), not `{ clientIds: [...] }`.
      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Subscribe/Clients/ClientList',
        ['c1'],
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
    it('publishes a flat, PascalCased client body (Id preserved) then polls until imported', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm4' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const c = { id: 'c1', name: 'Acme' } as any;

      vi.useFakeTimers();
      const pending = dtClient.createClient(c);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      // /Publish/Clients takes a ClientList envelope with a generated outer Id.
      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Clients',
        expect.objectContaining({
          Name: 'Acme',
          Description: 'Client list for Acme',
          Clients: [{ Id: 'c1', Name: 'Acme' }],
        }),
      );
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Message/PublishedMessageStatus',
        { params: { messageId: 'm4' } },
      );
    });
  });

  describe('updateClient', () => {
    it('re-publishes the client in a ClientList envelope to /SI/Publish/Clients then polls', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm4u' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const c = { id: 'c1', name: 'Updated Corp' } as any;

      vi.useFakeTimers();
      const pending = dtClient.updateClient(c);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Clients',
        expect.objectContaining({
          Name: 'Updated Corp',
          Clients: [{ Id: 'c1', Name: 'Updated Corp' }],
        }),
      );
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Message/PublishedMessageStatus',
        { params: { messageId: 'm4u' } },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Catalogs
  // -------------------------------------------------------------------------

  describe('getCatalog', () => {
    it('GETs /SI/Subscribe/ProductCatalogs with { id } param when unpaginated', async () => {
      const fixture = { id: 'cat1', name: 'Sony FW-85BZ40H' };
      mockHttp.get.mockResolvedValueOnce({ data: fixture });

      const result = await dtClient.getCatalog('cat1');

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ProductCatalogs',
        { params: { id: 'cat1' } },
      );
      expect(result).toEqual(fixture);
    });

    it('forwards pageNumber/pageSize to the API when provided', async () => {
      mockHttp.get.mockResolvedValueOnce({ data: { id: 'cat1' } });

      await dtClient.getCatalog('cat1', { pageNumber: 2, pageSize: 50 });

      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Subscribe/ProductCatalogs',
        { params: { id: 'cat1', pageNumber: 2, pageSize: 50 } },
      );
    });
  });

  describe('searchProducts', () => {
    it('lists containers, pages their Products, and filters client-side', async () => {
      // 1st GET: container list. 2nd GET: page 1 of that container's products.
      mockHttp.get
        .mockResolvedValueOnce({ data: [{ id: 'cat1' }] })
        .mockResolvedValueOnce({
          data: {
            id: 'cat1',
            TotalProductsCount: 2,
            Products: [
              { Model: 'FW-85BZ40H', Manufacturer: 'Sony' },
              { Model: 'MX-800', Manufacturer: 'Crestron' },
            ],
          },
        });

      const result = await dtClient.searchProducts({ searchText: 'sony', pageSize: 100 });

      expect(mockHttp.get).toHaveBeenNthCalledWith(
        1, '/SI/Subscribe/ProductCatalogs', { params: {} },
      );
      expect(mockHttp.get).toHaveBeenNthCalledWith(
        2, '/SI/Subscribe/ProductCatalogs', { params: { id: 'cat1', pageNumber: 1, pageSize: 100 } },
      );
      expect(result).toEqual([{ Model: 'FW-85BZ40H', Manufacturer: 'Sony' }]);
    });

    it('unwraps the real SI response shape ({Catalogs, TotalCount}), not a bare array', async () => {
      // The live SI API returns {Catalogs: [...], TotalCount: N} from
      // /Subscribe/ProductCatalogs, not a bare array. A prior bug iterated the
      // raw object directly ("containers is not iterable"). Regression guard.
      mockHttp.get
        .mockResolvedValueOnce({ data: { Catalogs: [{ Id: 'cat1' }], TotalCount: 1 } })
        .mockResolvedValueOnce({
          data: {
            Id: 'cat1',
            TotalProductsCount: 1,
            Products: [{ Model: 'FW-85BZ40H', Manufacturer: 'Sony' }],
          },
        });

      const result = await dtClient.searchProducts({ searchText: 'sony', pageSize: 100 });

      expect(result).toEqual([{ Model: 'FW-85BZ40H', Manufacturer: 'Sony' }]);
    });

    it('pages until TotalProductsCount is reached', async () => {
      mockHttp.get
        .mockResolvedValueOnce({ data: [{ id: 'cat1' }] })
        .mockResolvedValueOnce({ data: { TotalProductsCount: 3, Products: [{ Model: 'a-hdmi' }, { Model: 'b' }] } })
        .mockResolvedValueOnce({ data: { TotalProductsCount: 3, Products: [{ Model: 'c-hdmi' }] } });

      const result = await dtClient.searchProducts({ searchText: 'hdmi', pageSize: 2 });

      expect(mockHttp.get).toHaveBeenCalledTimes(3);
      expect(result).toEqual([{ Model: 'a-hdmi' }, { Model: 'c-hdmi' }]);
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
    it('publishes a flat task body then polls until imported', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm1' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const task = { id: 't1', name: 'Cable run', projectId: 'p1' } as any;

      vi.useFakeTimers();
      const pending = dtClient.createTask(task);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/Task',
        expect.objectContaining({ IntegrationId: 't1', ProjectId: 'p1', Name: 'Cable run' }),
      );
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Message/PublishedMessageStatus',
        { params: { messageId: 'm1' } },
      );
    });
  });

  describe('updateTask', () => {
    it('publishes update fields then polls until imported', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm2' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const task = { id: 't1', name: 'Complete' } as any;

      vi.useFakeTimers();
      const pending = dtClient.updateTask(task);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/UpdateTask',
        {
          TaskId: 't1',
          UpdateFields: [{ TaskFieldId: 1, Value: 'Complete' }],
        },
      );
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Message/PublishedMessageStatus',
        { params: { messageId: 'm2' } },
      );
    });

    it('pairs Start Date with End Date (fetches existing Start) when only dueDate is updated', async () => {
      // SI rejects an End-only update; updateTask must also send Start Date (3),
      // sourced from the task's existing Start.
      mockHttp.get.mockResolvedValueOnce({ data: { Id: 't1', Start: '2026-01-01T09:00:00' } }); // getTask
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'mDue' } });                     // publish
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });                            // poll
      const task = { id: 't1', dueDate: '2026-08-15T17:00:00' } as any;

      vi.useFakeTimers();
      const pending = dtClient.updateTask(task);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      expect(mockHttp.get).toHaveBeenCalledWith('/SI/Subscribe/Tasks', { params: { id: 't1' } });
      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/UpdateTask',
        {
          TaskId: 't1',
          UpdateFields: [
            { TaskFieldId: 4, Value: '2026-08-15T17:00:00' },
            { TaskFieldId: 3, Value: '2026-01-01T09:00:00' },
          ],
        },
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
    it('publishes a flat NewServiceOrder body (IntegrationId + Name + Start/End) then polls until imported', async () => {
      mockHttp.post.mockResolvedValueOnce({ data: { MessageId: 'm5' } });
      mockHttp.get.mockResolvedValueOnce({ data: { StatusId: 2 } });
      const order = { id: 'so1', name: 'Emergency repair' } as any;

      vi.useFakeTimers();
      const pending = dtClient.createServiceOrder(order);
      await vi.advanceTimersByTimeAsync(2000);
      await pending;
      vi.useRealTimers();

      // NewServiceOrder keys on IntegrationId (not Id) and requires Start/End.
      expect(mockHttp.post).toHaveBeenCalledWith(
        '/SI/Publish/ServiceOrder',
        expect.objectContaining({ IntegrationId: 'so1', Name: 'Emergency repair' }),
      );
      expect(mockHttp.get).toHaveBeenCalledWith(
        '/SI/Message/PublishedMessageStatus',
        { params: { messageId: 'm5' } },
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
