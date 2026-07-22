import crypto from 'crypto';
import axios from 'axios';
import axiosRetry from 'axios-retry';

// Provide local aliases for axios types.  The stub does not export these names
// so we declare them here for type purposes only.  They are set to `any`
// because the concrete type is not available in this environment.
type AxiosInstance = any;
type AxiosRequestConfig = any;
import { getConfig } from '../config.js';

import logger from '../logger.js';
import {
  Project,
  Client,
  Catalog,
  Task,
  ServiceOrder,
  PurchaseOrder,
} from '../types/dtools.js';

/**
 * Options for paginated list endpoints.  pageNumber defaults to 1 and pageSize
 * defaults to 50 as these are common defaults in the SI API.  The API
 * documentation encourages pagination to avoid overloading the queue and
 * network.
 */
export interface PaginationOptions {
  pageNumber?: number;
  pageSize?: number;
  includeImported?: boolean;
  includeArchived?: boolean;
  includeDeleted?: boolean;
  searchText?: string;
  [key: string]: unknown;
}

/**
 * Outcome of an async Publish call. `statusId` 2 = imported, 1 = still queued
 * (D-Tools may import via a desktop-client sync pass that outlasts our poll
 * window -- this is not a failure), 3 never appears here since publishAndPoll
 * throws on StatusId 3 instead.
 */
export interface PublishResult {
  messageId: string;
  statusId: number;
  errorMessage?: string;
}

/** Human-readable outcome for a tool response, given a PublishResult. */
export function describePublishResult(
  entityLabel: string,
  name: string,
  result: PublishResult,
  action: 'created' | 'updated' = 'created'
): string {
  if (result.statusId === 2) {
    return `${entityLabel} ${name} ${action} successfully`;
  }
  return (
    `${entityLabel} ${name} was queued but is still pending import ` +
    `(messageId ${result.messageId}) -- D-Tools sometimes imports via a slower ` +
    `desktop-client sync pass. Check again shortly; this is not necessarily a failure.`
  );
}

/**
 * A light‑weight client for the D‑Tools System Integrator API.  It encapsulates
 * Axios configuration, attaches the API key on each request and applies
 * retry/backoff policies for transient failures.  Only the subset of
 * endpoints necessary for this MCP server are implemented here.  Refer to
 * the official SI API documentation for the complete list of endpoints.
 */

/**
 * Recursively convert all object keys from PascalCase to camelCase.
 * Exported at module scope (no `this`) so unit tests can exercise the real
 * normalization path without instantiating the API client.
 */
export function normalizePascalKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = key.charAt(0).toLowerCase() + key.slice(1);
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result[camelKey] = normalizePascalKeys(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      result[camelKey] = value.map((item) =>
        typeof item === 'object' && item !== null
          ? normalizePascalKeys(item as Record<string, unknown>)
          : item,
      );
    } else {
      result[camelKey] = value;
    }
  }
  return result;
}

export class DToolsClient {
  private http: AxiosInstance;

  constructor(baseURL: string, apiKey: string) {
    this.http = axios.create({
      baseURL,
      headers: { 'X-DTSI-ApiKey': apiKey },
      timeout: 30_000,
    });

    // Apply retry logic on transient errors (5xx or network).  Exponential
    // backoff with jitter helps to avoid thundering herds against the SI
    // queues.
    axiosRetry(this.http, {
      retries: 3,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => {
        // Retry on network errors or 5xx responses
        return (
          axiosRetry.isNetworkError(error) ||
          axiosRetry.isRetryableError(error) ||
          (error.response && error.response.status >= 500)
        );
      },
      onRetry: (retryCount, error, requestConfig) => {
        logger.warn(
          { error: error.message, method: requestConfig?.method, url: requestConfig?.url },
          `Retrying request (${retryCount}) due to transient error`
        );
      },
    });

    // Log error response bodies so we can debug API-level rejections (4xx)
    this.http.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.data) {
          logger.error(
            { status: error.response.status, data: error.response.data },
            'D-Tools API error response'
          );
        }
        return Promise.reject(error);
      },
    );
  }

  // ---------- Helpers ----------

  /**
   * Recursively convert all object keys from camelCase to PascalCase.
   * The D-Tools SI publish API expects PascalCase property names (.NET convention).
   */
  private toPascalCase(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const pascalKey = key.charAt(0).toUpperCase() + key.slice(1);
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        result[pascalKey] = this.toPascalCase(value as Record<string, unknown>);
      } else if (Array.isArray(value)) {
        result[pascalKey] = value.map((item) =>
          typeof item === 'object' && item !== null
            ? this.toPascalCase(item as Record<string, unknown>)
            : item,
        );
      } else {
        result[pascalKey] = value;
      }
    }
    return result;
  }

  // ---------- Projects ----------

  /**
   * Recursively convert all object keys from PascalCase to camelCase.
   * The D-Tools SI subscribe API returns PascalCase property names (.NET
   * convention) — e.g. `Items`, `UnitCost`, `UnitPrice`, `ComponentId` — but
   * our camelCase `Project`/`ProjectItem` types and the aggregate handlers
   * read `items`, `unitCost`, `unitPrice`, `componentId`. Exported (module
   * scope, no `this`) so unit tests can exercise the real normalization path
   * without instantiating the API client.
   */
  private fromPascalCase(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const camelKey = key.charAt(0).toLowerCase() + key.slice(1);
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        result[camelKey] = this.fromPascalCase(value as Record<string, unknown>);
      } else if (Array.isArray(value)) {
        result[camelKey] = value.map((item) =>
          typeof item === 'object' && item !== null
            ? this.fromPascalCase(item as Record<string, unknown>)
            : item,
        );
      } else {
        result[camelKey] = value;
      }
    }
    return result;
  }

  async getProject(id: string, coNumber?: string): Promise<Project> {
    const params: Record<string, unknown> = { id };
    if (coNumber) params.coNumber = coNumber;
    const response = await this.http.get('/SI/Subscribe/Projects', { params });
    // API returns a single project or change order; unwrap
    return response.data as Project;
  }

  /**
   * Fetch a project and normalize SI's PascalCase keys to the camelCase
   * `Project` shape. Use this for the aggregate tools (profitability /
   * equipment summary) which read `items`, `unitCost`, etc. The raw
   * `getProject` is left untouched because other consumers (e.g. the
   * dtools-dash BFF) rely on the raw PascalCase response.
   */
  async getProjectNormalized(id: string, coNumber?: string): Promise<Project> {
    const project = await this.getProject(id, coNumber);
    return this.fromPascalCase(project as Record<string, unknown>) as Project;
  }

  async listProjects(options: PaginationOptions = {}): Promise<Project[]> {
    const params: Record<string, unknown> = {
      ...options,
    };
    const response = await this.http.get('/SI/Subscribe/Projects', { params });
    return response.data as Project[];
  }

  async createProject(project: Project): Promise<PublishResult> {
    // D-Tools API expects a flat project object, NOT wrapped in { projects: [...] }.
    // Id must be a caller-supplied GUID (D-Tools upserts by it). Client is a plain
    // name string ("Client") -- D-Tools resolves or creates the client by that name
    // internally; there is no separate client-linking step, and clientId (D-Tools'
    // own generated id, returned on read) is not accepted on create.
    // BOM line items are NOT published here -- the create-project item shape
    // ({ productId, cost, price, ... }) is not the /Publish/Projects Items shape,
    // so it was silently ignored. Publish a project's BOM via addProjectItems()
    // after create instead. `items` is dropped to make that contract explicit.
    const { id, clientId, client, items, ...rest } = project as Project & {
      id?: string;
      clientId?: string;
      items?: unknown;
    };
    const body = this.toPascalCase(rest as Record<string, unknown>);
    body.Id = id || crypto.randomUUID();
    if (client) body.Client = client;
    if (!Array.isArray(body.Locations)) body.Locations = [];

    return this.publishAndPoll('/SI/Publish/Projects', body);
  }

  async updateProject(project: Project): Promise<PublishResult> {
    // Strategy (settled live 2026-07-20): merge-then-re-publish by Id to
    // /Publish/Projects, NOT /Publish/Projects/Update.
    //
    // /Publish/Projects/Update's UpdateFields take a numeric `ProjectFieldId`
    // (the docs show `{ ProjectFieldId, Value }`, e.g. 64) whose project-level
    // enum is NOT published anywhere and is unverifiable live -- imports return
    // 200/"queued" but the async status often never confirms in any poll window,
    // so a wrong/ignored field id fails silently. Rejected as unreliable.
    //
    // /Publish/Projects upserts by Id and follows omit=preserve / send=replace
    // semantics (verified live: a metadata-only re-publish that OMITS Locations
    // leaves the project's Locations and BOM intact and reaches StatusId 2).
    // Two corollaries drive this implementation:
    //   1. Name and Client are Required -- a partial update that omits them 400s.
    //      So we GET the existing record and merge them in when the caller didn't
    //      supply them.
    //   2. Because send=replace, we must NOT force `Locations: []` (the previous
    //      bug) -- that would WIPE the project's locations. We only send Locations
    //      when the caller explicitly provides them. BOM edits go through
    //      addProjectItems(); `items` is dropped here.
    const { id, clientId, client, items, locations, Locations, ...rest } =
      project as Project & {
        id?: string;
        clientId?: string;
        locations?: unknown;
        Locations?: unknown;
      };
    if (!id) throw new Error('updateProject requires the project id');

    // Fetch the existing record so Required fields survive a partial update.
    let existing: Project | undefined;
    try {
      existing = await this.getProject(id);
    } catch {
      existing = undefined;
    }

    const body = this.toPascalCase(rest as Record<string, unknown>);
    body.Id = id;

    const name = project.name ?? (existing?.Name as string | undefined) ?? existing?.name;
    if (!name) {
      throw new Error(
        `updateProject: project ${id} not found and no name supplied -- ` +
          `Name is Required on /Publish/Projects`
      );
    }
    body.Name = name;

    // Client is a plain name string on publish (D-Tools resolves it). The read
    // record exposes it as `Client`. Client is Required on /Publish/Projects
    // (an empty/omitted Client 400s: "Project 'Client' property value cannot be
    // empty."), so — mirroring the Name guard above — fail fast with a clear
    // message when neither the caller nor the existing record supplies one,
    // instead of emitting an empty Client and eating a raw 400.
    const clientName =
      client ?? (existing?.Client as string | undefined) ?? existing?.client;
    if (!clientName) {
      throw new Error(
        `updateProject: project ${id} not found and no client supplied -- ` +
          `Client is Required on /Publish/Projects`
      );
    }
    body.Client = clientName;

    // Only send Locations when the caller explicitly wants to change them;
    // omitting them preserves the existing hierarchy.
    const callerLocations = locations ?? Locations;
    if (Array.isArray(callerLocations)) body.Locations = callerLocations;

    return this.publishAndPoll('/SI/Publish/Projects', body);
  }

  /**
   * Add line items (BOM) to a project. ADD-ONLY: wraps NewProjectItems on the
   * flat /Publish/Projects/Update endpoint (verified live -- the same shape the
   * push_items.mjs probe used successfully). Updating/deleting existing items
   * (UpdateProjectItems / SIItemIdsToDelete) is out of scope here.
   *
   * Each item needs a catalog `componentId` (the product's `Id` from
   * GET /SI/Subscribe/ProductCatalogs?id=<catalogId>, NOT the catalog container
   * id) and a `locationId` (a project Location `Id` from get_project, e.g. "2").
   * `typeId` defaults to 1 (Product). Item ids are minted per item when absent.
   *
   * NOTE: item imports typically travel the slower desktop-client sync pass, so
   * this usually returns StatusId 1 (still pending) rather than 2 -- that is a
   * successful queue, not a failure (see publishAndPoll / describePublishResult).
   */
  async addProjectItems(
    projectId: string,
    items: Array<{
      componentId: string;
      quantity?: number;
      locationId?: string;
      description?: string;
      typeId?: number;
      id?: string;
    }>
  ): Promise<PublishResult> {
    if (!projectId) throw new Error('addProjectItems requires the project id');
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('addProjectItems requires at least one item');
    }

    const newProjectItems = items.map((item) => {
      const entry: Record<string, unknown> = {
        Id: item.id || crypto.randomUUID(),
        TypeId: item.typeId ?? 1, // 1 = Product
        ComponentId: item.componentId,
        Quantity: item.quantity ?? 1,
      };
      if (item.locationId !== undefined) entry.LocationId = item.locationId;
      if (item.description !== undefined) entry.Description = item.description;
      return entry;
    });

    return this.publishAndPoll('/SI/Publish/Projects/Update', {
      ProjectId: projectId,
      NewProjectItems: newProjectItems,
    });
  }

  async archiveProjects(ids: string[], archive = true): Promise<void> {
    const endpoint = archive
      ? '/SI/Publish/Projects/ArchiveProjects'
      : '/SI/Publish/Projects/UnarchiveProjects';
    // ArchiveProjects / UnarchiveProjects take a BARE JSON ARRAY of project-id
    // strings (`["id1","id2"]`) -- there is no `projectIds` (or any named)
    // wrapper property (per the SI API docs). Sending the wrapped object is a
    // silent no-op / 400.
    await this.http.post(endpoint, ids);
  }

  // ---------- Clients ----------

  async getClient(id: string): Promise<Client | undefined> {
    // POST /SI/Subscribe/Clients/ClientList takes a BARE JSON ARRAY of ids
    // (`["id"]`) -- NOT `{ clientIds: [...] }` (that shape 400s). Verified live
    // 2026-07-22: bare array returns HTTP 200 + the full Client object(s).
    const response = await this.http.post('/SI/Subscribe/Clients/ClientList', [id]);
    const clients: Client[] = response.data || [];
    return clients[0];
  }

  async listClients(options: PaginationOptions = {}): Promise<Client[]> {
    const response = await this.http.get('/SI/Subscribe/Clients', { params: options });
    return response.data as Client[];
  }

  async createClient(client: Client): Promise<PublishResult> {
    // The /Publish/Clients endpoint takes a ClientList envelope
    // ({ Id, Name, Description, Clients:[Client] }), NOT a bare { clients:[...] }.
    // A missing outer Id/Name is what produced the historical 400
    // "Client list 'Name' property value cannot be empty." The inner Client.Id
    // is a caller-supplied GUID (D-Tools upserts by it).
    const { id, ...rest } = client as Client & { id?: string };
    const clientBody = this.toPascalCase(rest as Record<string, unknown>);
    clientBody.Id = id || crypto.randomUUID();

    const envelope = {
      Id: crypto.randomUUID(),
      Name: client.name,
      Description: `Client list for ${client.name}`,
      Clients: [clientBody],
    };

    return this.publishAndPoll('/SI/Publish/Clients', envelope);
  }

  async updateClient(client: Client): Promise<PublishResult> {
    // Re-publish the client by its existing Id (D-Tools upserts by Id).
    // Prefer this over /Publish/Clients/Update (UpdateClient envelope needs a
    // ClientFieldId map that is NOT documented in the static API docs), so a
    // full re-publish is the reliable, doc-verified path. client.id is required.
    if (!client.id) {
      throw new Error('updateClient requires the client id');
    }
    const { id, ...rest } = client as Client & { id?: string };

    // Name is Required on the ClientList envelope -- a missing/empty Name 400s
    // ("Client list 'Name' property value cannot be empty."). When the caller
    // updates other fields without supplying a name, fetch the existing record
    // and reuse its name so a partial update doesn't fail.
    let name: string | undefined = client.name;
    if (!name) {
      let existing: Client | undefined;
      try {
        existing = await this.getClient(id as string);
      } catch {
        existing = undefined;
      }
      name = (existing?.Name as string | undefined) ?? existing?.name;
    }
    if (!name) {
      throw new Error(
        `updateClient: client ${id} not found and no name supplied -- ` +
          `Name is Required on /Publish/Clients`
      );
    }

    const clientBody = this.toPascalCase(rest as Record<string, unknown>);
    clientBody.Id = id;
    if (clientBody.Name === undefined) clientBody.Name = name;

    const envelope = {
      Id: crypto.randomUUID(),
      Name: name,
      Description: `Client list for ${name}`,
      Clients: [clientBody],
    };

    return this.publishAndPoll('/SI/Publish/Clients', envelope);
  }

  // ---------- Catalogs ----------

  /**
   * Retrieve a single product catalog *container* by id. The SI response is a
   * bare `ProductCatalog` object (`{ Id, Name, TotalProductsCount, Products[],
   * ... }`) whose `Products` array is PAGINATED — `pageNumber`/`pageSize` page
   * the products *inside* the catalog. Omitting them pulls the entire array in
   * one shot, which on a real catalog (8k+ products) blows the MCP transport
   * limit ("Connection closed"). Callers should page and stop once the
   * collected product count reaches `TotalProductsCount`.
   */
  async getCatalog(
    id: string,
    opts: { pageNumber?: number; pageSize?: number } = {}
  ): Promise<Catalog | undefined> {
    const params: Record<string, unknown> = { id };
    if (opts.pageNumber !== undefined) params.pageNumber = opts.pageNumber;
    if (opts.pageSize !== undefined) params.pageSize = opts.pageSize;
    const response = await this.http.get('/SI/Subscribe/ProductCatalogs', { params });
    // When id is provided, SI returns a single catalog object (or undefined).
    return response.data as Catalog;
  }

  /**
   * List product catalog *containers*. The SI response is the envelope
   * `{ Catalogs: [...], TotalCount: N }` (PascalCase) — this returns it raw so
   * callers (and `searchProducts`) can read `.Catalogs`. This is the honest
   * container search: `searchText` matches catalog names, NOT the products
   * inside them.
   */
  async listCatalogs(options: PaginationOptions = {}): Promise<Catalog[]> {
    const response = await this.http.get('/SI/Subscribe/ProductCatalogs', { params: options });
    return response.data as Catalog[];
  }

  /**
   * Real product/SKU search. The SI API has no dedicated product-search
   * endpoint, so this lists catalog containers, pages through each container's
   * `Products` array (via the paginated `getCatalog`) and filters client-side
   * on the product fields a human would search by. Results are capped at
   * `maxResults` (default 5000); hitting the cap logs a warning and truncates
   * rather than silently dropping matches.
   */
  async searchProducts(
    options: { searchText?: string; pageSize?: number; maxResults?: number } & PaginationOptions = {}
  ): Promise<Catalog[]> {
    const needle = String(options.searchText ?? '').toLowerCase();
    const pageSize = options.pageSize ?? 200;
    const maxResults = options.maxResults ?? 5000;

    // 1. List catalog containers. The live SI response is
    //    `{ Catalogs: [...], TotalCount }`; a prior bug iterated that object
    //    directly ("containers is not iterable"). Unwrap it (and tolerate a
    //    bare-array shape for defensiveness / older mocks).
    const containersResp = (await this.listCatalogs()) as unknown;
    const containers: Array<Record<string, unknown>> = Array.isArray(containersResp)
      ? (containersResp as Array<Record<string, unknown>>)
      : (((containersResp as Record<string, unknown>)?.Catalogs as Array<Record<string, unknown>>) ??
        ((containersResp as Record<string, unknown>)?.catalogs as Array<Record<string, unknown>>) ??
        []);

    const MATCH_FIELDS = [
      'Manufacturer',
      'Model',
      'PartNumber',
      'Category',
      'Description',
      'Name',
      'Tags',
    ];
    const results: Catalog[] = [];

    for (const container of containers) {
      const containerId = (container.Id ?? container.id) as string | undefined;
      if (!containerId) continue;

      let pageNumber = 1;
      // Page through this container's products until we've seen them all.
      for (;;) {
        const catalog = (await this.getCatalog(containerId, { pageNumber, pageSize })) as
          | Record<string, unknown>
          | undefined;
        const products = ((catalog?.Products as Array<Record<string, unknown>>) ?? []);
        if (products.length === 0) break;

        for (const product of products) {
          const haystack = MATCH_FIELDS.map((f) => String(product[f] ?? ''))
            .join(' ')
            .toLowerCase();
          if (!needle || haystack.includes(needle)) {
            results.push(product as Catalog);
            if (results.length >= maxResults) {
              logger.warn(
                { searchText: options.searchText, maxResults },
                'search_products hit maxResults cap -- results truncated'
              );
              return results;
            }
          }
        }

        const total = (catalog?.TotalProductsCount as number) ?? 0;
        if (pageNumber * pageSize >= total) break;
        pageNumber += 1;
      }
    }

    return results;
  }

  // ---------- Tasks ----------

  async getTask(id: string): Promise<Task | undefined> {
    const response = await this.http.get('/SI/Subscribe/Tasks', { params: { id } });
    return response.data as Task;
  }

  async listTasks(options: PaginationOptions = {}): Promise<Task[]> {
    const response = await this.http.get('/SI/Subscribe/Tasks', { params: options });
    return response.data as Task[];
  }

  async createTask(task: Task): Promise<PublishResult> {
    // D-Tools API expects a flat task object, NOT wrapped in { tasks: [...] }
    const raw = task as Record<string, unknown>;
    const now = new Date().toISOString();
    const body: Record<string, unknown> = {
      IntegrationId: task.id || raw.IntegrationId || crypto.randomUUID(),
      ProjectId: task.projectId,
      Name: task.name,
      Start: raw.start || task.dueDate || now,
      End: raw.end || task.dueDate || now,
    };
    if (task.description) body.Description = task.description;

    return this.publishAndPoll('/SI/Publish/Task', body);
  }

  /**
   * Publish to a D-Tools endpoint and poll until the async message is imported.
   * Throws on explicit failure (StatusId 3). D-Tools often imports Publish
   * messages via a desktop-client sync pass rather than immediately server-side
   * -- that can take much longer than any reasonable poll window, so exhausting
   * retries is reported back as still-pending (StatusId 1), NOT thrown as an
   * error; the message was accepted and may still complete later.
   */
  private async publishAndPoll(
    endpoint: string,
    body: Record<string, unknown>,
    maxRetries = 15,
    retryDelayMs = 2000
  ): Promise<{ messageId: string; statusId: number; errorMessage?: string }> {
    // 1. Publish — get MessageId
    const publishResponse = await this.http.post(endpoint, body);
    const messageId: string = publishResponse.data?.MessageId || publishResponse.data?.messageId;
    if (!messageId) {
      throw new Error(`No MessageId in publish response from ${endpoint}`);
    }

    // 2. Poll for completion
    for (let i = 0; i < maxRetries; i++) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      const pollResponse = await this.http.get('/SI/Message/PublishedMessageStatus', {
        params: { messageId },
      });
      const status = pollResponse.data;
      const statusId: number = status?.StatusId ?? status?.statusId;

      if (statusId === 2) {
        // Imported — success
        return { messageId, statusId: 2 };
      }
      if (statusId === 3) {
        // Failed
        const errorMessage = status?.ErrorMessage ?? status?.errorMessage ?? 'Unknown error';
        throw new Error(`Publish failed: ${errorMessage}`);
      }
      // StatusId 1 = Pending — continue polling
      logger.info({ messageId, attempt: i + 1 }, 'Publish pending, retrying...');
    }

    logger.warn({ messageId }, 'Publish still pending after max retries -- reporting as queued, not failed');
    return { messageId, statusId: 1 };
  }

  async updateTask(task: Task): Promise<PublishResult> {
    const updateFields: Array<{ TaskFieldId: number; Value: string }> = [];

    // Map known fields to their TaskFieldId values (from D-Tools API docs):
    //   1=Name, 2=Description, 3=StartDate, 4=EndDate, 5=Status, 6=PercentComplete, 7=Notes
    if (task.name) updateFields.push({ TaskFieldId: 1, Value: task.name });
    if (task.description) updateFields.push({ TaskFieldId: 2, Value: task.description });
    if (task.dueDate) updateFields.push({ TaskFieldId: 4, Value: task.dueDate });
    if (task.status) updateFields.push({ TaskFieldId: 5, Value: task.status });

    // Also check raw properties the API passes through (e.g. progress, start, end)
    const raw = task as Record<string, unknown>;
    if (!task.status && raw.progress) updateFields.push({ TaskFieldId: 5, Value: raw.progress as string });
    if (!task.dueDate && raw.start) updateFields.push({ TaskFieldId: 3, Value: raw.start as string });
    if (!task.dueDate && raw.end) updateFields.push({ TaskFieldId: 4, Value: raw.end as string });
    if (raw.percentComplete !== undefined && raw.percentComplete !== null) {
      updateFields.push({ TaskFieldId: 6, Value: String(raw.percentComplete) });
    }

    // SI rejects an End Date (4) update that doesn't also set Start Date (3):
    // "Task must update Start Date if End Date is updated." When the caller sets
    // dueDate/end but no start, pull the task's existing Start and include it so
    // a due-date-only edit succeeds (fall back to the End value if unavailable).
    const endField = updateFields.find((f) => f.TaskFieldId === 4);
    const hasStart = updateFields.some((f) => f.TaskFieldId === 3);
    if (endField && !hasStart) {
      let existingStart: string | undefined;
      try {
        const existing = (await this.getTask(task.id)) as Record<string, unknown> | undefined;
        existingStart = (existing?.Start as string) ?? (existing?.start as string) ?? undefined;
      } catch {
        existingStart = undefined;
      }
      updateFields.push({ TaskFieldId: 3, Value: existingStart ?? endField.Value });
    }

    return this.publishAndPoll('/SI/Publish/UpdateTask', {
      TaskId: task.id,
      UpdateFields: updateFields,
    });
  }

  // ---------- Service Orders ----------

  async getServiceOrder(id: string): Promise<ServiceOrder | undefined> {
    const response = await this.http.get('/SI/Subscribe/ServiceOrders', { params: { id } });
    return response.data as ServiceOrder;
  }

  async listServiceOrders(options: PaginationOptions = {}): Promise<ServiceOrder[]> {
    const response = await this.http.get('/SI/Subscribe/ServiceOrders', { params: options });
    return response.data as ServiceOrder[];
  }

  async createServiceOrder(order: ServiceOrder): Promise<PublishResult> {
    // /Publish/ServiceOrder takes a flat `NewServiceOrder` body:
    //   { IntegrationId, Client, ClientNumber, Name, Start, End, Description }
    // Two things the old code got wrong: (1) it used `Id`, but this endpoint
    // keys on `IntegrationId` (a caller GUID), and (2) it blindly PascalCased
    // arbitrary ServiceOrder fields (projectId/status/items) that NewServiceOrder
    // does not accept, while never sending the Required Start/End. `Client` is a
    // plain name string (like Publish/Projects), not a clientId reference.
    // NOTE: this endpoint is NOT independently verified live -- human testing.
    const raw = order as Record<string, unknown>;
    const now = new Date().toISOString();
    const body: Record<string, unknown> = {
      IntegrationId: order.id || (raw.IntegrationId as string) || crypto.randomUUID(),
      Name: order.name,
      Start: (raw.start as string) || order.dueDate || now,
      End: (raw.end as string) || order.dueDate || now,
    };
    const clientName = (raw.client as string) ?? (raw.Client as string);
    if (clientName) body.Client = clientName;
    const clientNumber = (raw.clientNumber as string) ?? (raw.ClientNumber as string);
    if (clientNumber) body.ClientNumber = clientNumber;
    if (order.description) body.Description = order.description;

    return this.publishAndPoll('/SI/Publish/ServiceOrder', body);
  }

  // ---------- Purchase Orders ----------

  async getPurchaseOrder(id: string): Promise<PurchaseOrder | undefined> {
    const response = await this.http.get('/SI/Subscribe/PurchaseOrders', { params: { id } });
    return response.data as PurchaseOrder;
  }

  async listPurchaseOrders(options: PaginationOptions = {}): Promise<PurchaseOrder[]> {
    const response = await this.http.get('/SI/Subscribe/PurchaseOrders', { params: options });
    return response.data as PurchaseOrder[];
  }

  // Additional helper to gracefully map errors to user‑friendly messages
  private handleError(error: any): void {
    if (error.response) {
      const { status, data } = error.response;
      logger.error({ status, data }, 'D‑Tools API responded with an error');
    } else if (error.request) {
      logger.error({ error: error.message }, 'No response received from D‑Tools API');
    } else {
      logger.error({ error: error.message }, 'Error creating request to D‑Tools API');
    }
    throw error;
  }
}

// Export a singleton instance configured from environment variables.
// Lazy initialization to allow CLI tools to run without env vars
let clientInstance: DToolsClient | null = null;
export function getClient(): DToolsClient {
  if (!clientInstance) {
    const config = getConfig();
    clientInstance = new DToolsClient(config.DTOOLS_API_URL, config.DTOOLS_API_KEY);
  }
  return clientInstance;
}
// Default export for backward compatibility
export default new Proxy({} as DToolsClient, {
  get(target, prop) {
    return getClient()[prop as keyof DToolsClient];
  },
});