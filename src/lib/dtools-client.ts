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
 * A light‑weight client for the D‑Tools System Integrator API.  It encapsulates
 * Axios configuration, attaches the API key on each request and applies
 * retry/backoff policies for transient failures.  Only the subset of
 * endpoints necessary for this MCP server are implemented here.  Refer to
 * the official SI API documentation for the complete list of endpoints.
 */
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
  }

  // ---------- Projects ----------

  async getProject(id: string, coNumber?: string): Promise<Project> {
    const params: Record<string, unknown> = { id };
    if (coNumber) params.coNumber = coNumber;
    const response = await this.http.get('/SI/Subscribe/Projects', { params });
    // API returns a single project or change order; unwrap
    return response.data as Project;
  }

  async listProjects(options: PaginationOptions = {}): Promise<Project[]> {
    const params: Record<string, unknown> = {
      ...options,
    };
    const response = await this.http.get('/SI/Subscribe/Projects', { params });
    return response.data as Project[];
  }

  async createProject(project: Project): Promise<void> {
    // The API accepts a list of projects; wrap in array
    await this.http.post('/SI/Publish/Projects', { projects: [project] });
  }

  async updateProject(project: Project): Promise<void> {
    // Use the update endpoint for a single project
    await this.http.post('/SI/Publish/Projects/Update', { projects: [project] });
  }

  async archiveProjects(ids: string[], archive = true): Promise<void> {
    const endpoint = archive
      ? '/SI/Publish/Projects/ArchiveProjects'
      : '/SI/Publish/Projects/UnarchiveProjects';
    await this.http.post(endpoint, { projectIds: ids });
  }

  // ---------- Clients ----------

  async getClient(id: string): Promise<Client | undefined> {
    // The client list endpoint accepts a list of ids via POST
    const response = await this.http.post('/SI/Subscribe/Clients/ClientList', {
      clientIds: [id],
    });
    const clients: Client[] = response.data || [];
    return clients[0];
  }

  async listClients(options: PaginationOptions = {}): Promise<Client[]> {
    const response = await this.http.get('/SI/Subscribe/Clients', { params: options });
    return response.data as Client[];
  }

  async createClient(client: Client): Promise<void> {
    // Publish a list of clients; SI accepts arrays
    await this.http.post('/SI/Publish/Clients', { clients: [client] });
  }

  async updateClient(client: Client): Promise<void> {
    await this.http.post('/SI/Publish/Clients/Update', { clients: [client] });
  }

  // ---------- Catalogs ----------

  async getCatalog(id: string): Promise<Catalog | undefined> {
    const response = await this.http.get('/SI/Subscribe/ProductCatalogs', {
      params: { id },
    });
    // When id is provided, SI returns a single catalog or undefined
    return response.data as Catalog;
  }

  async searchProducts(options: PaginationOptions = {}): Promise<Catalog[]> {
    const response = await this.http.get('/SI/Subscribe/ProductCatalogs', { params: options });
    return response.data as Catalog[];
  }

  async listCatalogs(options: PaginationOptions = {}): Promise<Catalog[]> {
    return this.searchProducts(options);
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

  async createTask(task: Task): Promise<void> {
    await this.http.post('/SI/Publish/Task', { tasks: [task] });
  }

  async updateTask(task: Task): Promise<void> {
    await this.http.post('/SI/Publish/UpdateTask', { tasks: [task] });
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

  async createServiceOrder(order: ServiceOrder): Promise<void> {
    await this.http.post('/SI/Publish/ServiceOrder', { serviceOrders: [order] });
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