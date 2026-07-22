#!/usr/bin/env node
/**
 * MCP Tool Testing CLI
 *
 * A command-line interface for testing MCP tools without needing an MCP client
 * like Claude Desktop. This tool allows developers to:
 * - List all available tools with their descriptions
 * - Run specific tools with JSON arguments
 * - Use mock API for testing (via --mock flag)
 * - Interactively select tools and enter arguments
 */

import z from 'zod';
import type { DToolsClient } from '../lib/dtools-client.js';
import type {
  Project,
  Client,
  Catalog,
  Task,
  ServiceOrder,
  PurchaseOrder,
} from '../types/dtools.js';
import * as readline from 'readline';

// ============================================================================
// Type Definitions
// ============================================================================

interface ToolDefinition {
  name: string;
  description: string;
  category: string;
  schema: any;
  handler: (args: any, client: DToolsClient) => Promise<ToolResponse>;
}

interface ToolResponse {
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
}

// ============================================================================
// Color and Formatting Utilities
// ============================================================================

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

function color(colorName: keyof typeof colors, text: string): string {
  return `${colors[colorName]}${text}${colors.reset}`;
}

function printHeader(title: string): void {
  console.log('\n' + color('cyan', '═'.repeat(60)));
  console.log(color('bright', color('cyan', `  ${title}`)));
  console.log(color('cyan', '═'.repeat(60)) + '\n');
}

function printSuccess(message: string): void {
  console.log(color('green', '✓ ') + message);
}

function printError(message: string): void {
  console.error(color('red', '✗ ') + message);
}

function printInfo(message: string): void {
  console.log(color('blue', 'ℹ ') + message);
}

// ============================================================================
// Tool Registry
// ============================================================================

const tools: ToolDefinition[] = [
  // Projects (7 tools)
  {
    name: 'get_project',
    description: 'Retrieve a single project or change order by ID',
    category: 'Projects',
    schema: z.object({
      id: z.string().min(1).describe('Project ID'),
      coNumber: z.string().optional().describe('Optional change order number'),
    }),
    handler: async ({ id, coNumber }, client) => {
      const project = await client.getProject(id, coNumber);
      return {
        content: [{ type: 'text', text: JSON.stringify(project, null, 2) }],
      };
    },
  },
  {
    name: 'list_projects',
    description: 'List projects with optional filters and pagination',
    category: 'Projects',
    schema: z.object({
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number (default: 1)'),
      pageSize: z.coerce.number().int().positive().optional().describe('Items per page (default: 50)'),
      includeImported: z.boolean().optional().describe('Include imported projects'),
      includeArchived: z.boolean().optional().describe('Include archived projects'),
      includeDeleted: z.boolean().optional().describe('Include deleted projects'),
      searchText: z.string().optional().describe('Search text filter'),
    }),
    handler: async (args, client) => {
      const projects = await client.listProjects(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(projects, null, 2) }],
      };
    },
  },
  {
    name: 'create_project',
    description: 'Create a new project with optional items',
    category: 'Projects',
    schema: z.object({
      project: z.object({
        id: z.string().optional().describe('Optional project ID (auto-generated if not provided)'),
        number: z.string().optional().describe('Project number'),
        name: z.string().min(1).describe('Project name (required)'),
        description: z.string().optional().describe('Project description'),
        clientId: z.string().optional().describe('Associated client ID'),
        status: z.string().optional().describe('Project status'),
        items: z.array(
          z.object({
            productId: z.string().min(1).describe('Product ID'),
            quantity: z.number().optional().describe('Quantity'),
            cost: z.number().optional().describe('Unit cost'),
            price: z.number().optional().describe('Unit price'),
            name: z.string().optional().describe('Item name'),
            category: z.string().optional().describe('Item category'),
          })
        ).optional().describe('Project items/equipment'),
      }),
    }),
    handler: async ({ project }, client) => {
      const newProject: Project = {
        id: project.id || Date.now().toString(),
        ...project,
      };
      await client.createProject(newProject);
      return {
        content: [{ type: 'text', text: `Project ${newProject.name} created successfully` }],
      };
    },
  },
  {
    name: 'update_project',
    description: 'Update an existing project',
    category: 'Projects',
    schema: z.object({
      project: z.object({
        id: z.string().min(1).describe('Project ID (required)'),
        number: z.string().optional().describe('Project number'),
        name: z.string().optional().describe('Project name'),
        description: z.string().optional().describe('Project description'),
        clientId: z.string().optional().describe('Associated client ID'),
        status: z.string().optional().describe('Project status'),
        archived: z.boolean().optional().describe('Archive status'),
        items: z.array(
          z.object({
            id: z.string().optional().describe('Item ID'),
            productId: z.string().min(1).describe('Product ID'),
            quantity: z.number().optional().describe('Quantity'),
            cost: z.number().optional().describe('Unit cost'),
            price: z.number().optional().describe('Unit price'),
            name: z.string().optional().describe('Item name'),
            category: z.string().optional().describe('Item category'),
          })
        ).optional().describe('Project items/equipment'),
      }),
    }),
    handler: async ({ project }, client) => {
      await client.updateProject(project as Project);
      return {
        content: [{ type: 'text', text: `Project ${project.id} updated successfully` }],
      };
    },
  },
  {
    name: 'archive_project',
    description: 'Archive or unarchive projects',
    category: 'Projects',
    schema: z.object({
      ids: z.array(z.string().min(1)).describe('Array of project IDs to archive/unarchive'),
      archive: z.boolean().default(true).describe('true to archive, false to unarchive'),
    }),
    handler: async ({ ids, archive }, client) => {
      await client.archiveProjects(ids, archive);
      const action = archive ? 'archived' : 'unarchived';
      return {
        content: [{ type: 'text', text: `Projects ${ids.join(', ')} ${action} successfully` }],
      };
    },
  },
  {
    name: 'analyze_project_profitability',
    description: 'Analyze project profitability based on item costs and prices',
    category: 'Projects',
    schema: z.object({
      id: z.string().min(1).describe('Project ID to analyze'),
    }),
    handler: async ({ id }, client) => {
      const project = await client.getProject(id);
      if (!project || !project.items) {
        return {
          content: [{ type: 'text', text: `Project ${id} has no items to analyse` }],
        };
      }
      const totals = project.items.reduce(
        (acc, item) => {
          const qty = item.quantity ?? 1;
          const cost = (item.cost ?? 0) * qty;
          const revenue = (item.price ?? 0) * qty;
          acc.totalCost += cost;
          acc.totalRevenue += revenue;
          acc.totalProfit += revenue - cost;
          return acc;
        },
        { totalCost: 0, totalRevenue: 0, totalProfit: 0 }
      );
      const margin = totals.totalRevenue === 0 ? 0 : totals.totalProfit / totals.totalRevenue;
      const summary = {
        projectId: id,
        totalCost: totals.totalCost,
        totalRevenue: totals.totalRevenue,
        totalProfit: totals.totalProfit,
        grossMargin: margin,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }],
      };
    },
  },
  {
    name: 'get_equipment_summary',
    description: 'Get equipment summary grouped by category',
    category: 'Projects',
    schema: z.object({
      id: z.string().min(1).describe('Project ID'),
    }),
    handler: async ({ id }, client) => {
      const project = await client.getProject(id);
      if (!project || !project.items) {
        return {
          content: [{ type: 'text', text: `Project ${id} has no equipment items` }],
        };
      }
      const summary: Record<string, { quantity: number; totalCost: number }> = {};
      project.items.forEach((item) => {
        const key = item.category || item.productId;
        const qty = item.quantity ?? 1;
        const cost = (item.cost ?? 0) * qty;
        if (!summary[key]) {
          summary[key] = { quantity: 0, totalCost: 0 };
        }
        summary[key].quantity += qty;
        summary[key].totalCost += cost;
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }],
      };
    },
  },

  // Clients (4 tools)
  {
    name: 'get_client',
    description: 'Retrieve a single client by ID',
    category: 'Clients',
    schema: z.object({
      id: z.string().min(1).describe('Client ID'),
    }),
    handler: async ({ id }, client) => {
      const clientRec = await client.getClient(id);
      if (!clientRec) {
        return {
          content: [{ type: 'text', text: `Client ${id} not found` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(clientRec, null, 2) }],
      };
    },
  },
  {
    name: 'list_clients',
    description: 'List clients with optional pagination and search',
    category: 'Clients',
    schema: z.object({
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number'),
      pageSize: z.coerce.number().int().positive().optional().describe('Items per page'),
      includeImported: z.boolean().optional().describe('Include imported clients'),
      includeDeleted: z.boolean().optional().describe('Include deleted clients'),
      searchText: z.string().optional().describe('Search text filter'),
    }),
    handler: async (args, client) => {
      const clients = await client.listClients(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(clients, null, 2) }],
      };
    },
  },
  {
    name: 'create_client',
    description: 'Create a new client record',
    category: 'Clients',
    schema: z.object({
      client: z.object({
        id: z.string().optional().describe('Optional client ID'),
        name: z.string().min(1).describe('Client name (required)'),
        email: z.string().email().optional().describe('Email address'),
        phone: z.string().optional().describe('Phone number'),
        company: z.string().optional().describe('Company name'),
        address: z.string().optional().describe('Physical address'),
      }),
    }),
    handler: async ({ client: cli }, client) => {
      const newClient: Client = {
        id: cli.id || Date.now().toString(),
        ...cli,
      };
      await client.createClient(newClient);
      return {
        content: [{ type: 'text', text: `Client ${newClient.name} created successfully` }],
      };
    },
  },
  {
    name: 'update_client',
    description: 'Update existing client information',
    category: 'Clients',
    schema: z.object({
      client: z.object({
        id: z.string().min(1).describe('Client ID (required)'),
        name: z.string().optional().describe('Client name'),
        email: z.string().email().optional().describe('Email address'),
        phone: z.string().optional().describe('Phone number'),
        company: z.string().optional().describe('Company name'),
        address: z.string().optional().describe('Physical address'),
      }),
    }),
    handler: async ({ client: cli }, client) => {
      await client.updateClient(cli as Client);
      return {
        content: [{ type: 'text', text: `Client ${cli.id} updated successfully` }],
      };
    },
  },

  // Catalogs (3 tools)
  {
    name: 'get_catalog',
    description: 'Retrieve a specific catalog container by ID (paginated Products)',
    category: 'Catalogs',
    schema: z.object({
      id: z.string().min(1).describe('Catalog ID'),
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number (default 1)'),
      pageSize: z.coerce.number().int().positive().optional().describe('Products per page (default 100)'),
    }),
    handler: async ({ id, pageNumber, pageSize }, client) => {
      const catalog = await client.getCatalog(id, {
        pageNumber: pageNumber ?? 1,
        pageSize: pageSize ?? 100,
      });
      if (!catalog) {
        return {
          content: [{ type: 'text', text: `Catalog ${id} not found` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(catalog, null, 2) }],
      };
    },
  },
  {
    name: 'search_products',
    description: 'Search individual products/SKUs across all catalogs by keyword',
    category: 'Catalogs',
    schema: z.object({
      searchText: z.string().min(1).describe('Search text (required)'),
      pageSize: z.coerce.number().int().positive().optional().describe('Products fetched per catalog page'),
      maxResults: z.coerce.number().int().positive().optional().describe('Max matches to return (default 5000)'),
    }),
    handler: async ({ searchText, pageSize, maxResults }, client) => {
      const products = await client.searchProducts({ searchText, pageSize, maxResults });
      return {
        content: [{ type: 'text', text: JSON.stringify(products, null, 2) }],
      };
    },
  },
  {
    name: 'list_catalogs',
    description: 'List all available catalogs with pagination',
    category: 'Catalogs',
    schema: z.object({
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number'),
      pageSize: z.coerce.number().int().positive().optional().describe('Items per page'),
      searchText: z.string().optional().describe('Search text filter'),
    }),
    handler: async (args, client) => {
      const catalogs = await client.listCatalogs(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(catalogs, null, 2) }],
      };
    },
  },

  // Tasks (4 tools)
  {
    name: 'get_task',
    description: 'Retrieve a single task by ID',
    category: 'Tasks',
    schema: z.object({
      id: z.string().min(1).describe('Task ID'),
    }),
    handler: async ({ id }, client) => {
      const task = await client.getTask(id);
      if (!task) {
        return {
          content: [{ type: 'text', text: `Task ${id} not found` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(task, null, 2) }],
      };
    },
  },
  {
    name: 'list_tasks',
    description: 'List tasks with optional filters',
    category: 'Tasks',
    schema: z.object({
      projectId: z.string().optional().describe('Filter by project ID'),
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number'),
      pageSize: z.coerce.number().int().positive().optional().describe('Items per page'),
      includeImported: z.boolean().optional().describe('Include imported tasks'),
      includeDeleted: z.boolean().optional().describe('Include deleted tasks'),
      searchText: z.string().optional().describe('Search text filter'),
    }),
    handler: async (args, client) => {
      const tasks = await client.listTasks(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(tasks, null, 2) }],
      };
    },
  },
  {
    name: 'create_task',
    description: 'Create a new task for a project',
    category: 'Tasks',
    schema: z.object({
      task: z.object({
        id: z.string().optional().describe('Optional task ID'),
        projectId: z.string().optional().describe('Associated project ID'),
        name: z.string().min(1).describe('Task name (required)'),
        description: z.string().optional().describe('Task description'),
        status: z.string().optional().describe('Task status'),
        assignee: z.string().optional().describe('Assigned user/email'),
        dueDate: z.string().optional().describe('Due date (ISO format)'),
      }),
    }),
    handler: async ({ task: t }, client) => {
      const newTask: Task = { id: t.id || Date.now().toString(), ...t };
      await client.createTask(newTask);
      return {
        content: [{ type: 'text', text: `Task ${newTask.name} created successfully` }],
      };
    },
  },
  {
    name: 'update_task',
    description: 'Update task details or status',
    category: 'Tasks',
    schema: z.object({
      task: z.object({
        id: z.string().min(1).describe('Task ID (required)'),
        projectId: z.string().optional().describe('Associated project ID'),
        name: z.string().optional().describe('Task name'),
        description: z.string().optional().describe('Task description'),
        status: z.string().optional().describe('Task status'),
        assignee: z.string().optional().describe('Assigned user/email'),
        dueDate: z.string().optional().describe('Due date (ISO format)'),
      }),
    }),
    handler: async ({ task: t }, client) => {
      await client.updateTask(t as Task);
      return {
        content: [{ type: 'text', text: `Task ${t.id} updated successfully` }],
      };
    },
  },

  // Service Orders (3 tools)
  {
    name: 'get_service_order',
    description: 'Retrieve a service order by ID',
    category: 'Service Orders',
    schema: z.object({
      id: z.string().min(1).describe('Service order ID'),
    }),
    handler: async ({ id }, client) => {
      const order = await client.getServiceOrder(id);
      if (!order) {
        return {
          content: [{ type: 'text', text: `Service order ${id} not found` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(order, null, 2) }],
      };
    },
  },
  {
    name: 'list_service_orders',
    description: 'List service orders with filters',
    category: 'Service Orders',
    schema: z.object({
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number'),
      pageSize: z.coerce.number().int().positive().optional().describe('Items per page'),
      includeImported: z.boolean().optional().describe('Include imported orders'),
      includeDeleted: z.boolean().optional().describe('Include deleted orders'),
      searchText: z.string().optional().describe('Search text filter'),
      clients: z.array(z.string()).optional().describe('Filter by client IDs'),
      progresses: z.array(z.string()).optional().describe('Filter by progress statuses'),
    }),
    handler: async (args, client) => {
      const orders = await client.listServiceOrders(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(orders, null, 2) }],
      };
    },
  },
  {
    name: 'create_service_order',
    description: 'Create a new service order',
    category: 'Service Orders',
    schema: z.object({
      serviceOrder: z.object({
        id: z.string().optional().describe('Optional service order ID'),
        projectId: z.string().optional().describe('Associated project ID'),
        clientId: z.string().optional().describe('Associated client ID'),
        name: z.string().min(1).describe('Service order name (required)'),
        description: z.string().optional().describe('Description'),
        status: z.string().optional().describe('Status'),
        dueDate: z.string().optional().describe('Due date (ISO format)'),
        items: z.array(
          z.object({
            description: z.string().optional().describe('Item description'),
            quantity: z.number().optional().describe('Quantity'),
            unitPrice: z.number().optional().describe('Unit price'),
          })
        ).optional().describe('Line items'),
      }),
    }),
    handler: async ({ serviceOrder }, client) => {
      const newOrder: ServiceOrder = {
        id: serviceOrder.id || Date.now().toString(),
        ...serviceOrder,
      };
      await client.createServiceOrder(newOrder);
      return {
        content: [{ type: 'text', text: `Service order ${newOrder.name} created successfully` }],
      };
    },
  },

  // Purchase Orders (2 tools)
  {
    name: 'get_purchase_order',
    description: 'Retrieve a purchase order by ID',
    category: 'Purchase Orders',
    schema: z.object({
      id: z.string().min(1).describe('Purchase order ID'),
    }),
    handler: async ({ id }, client) => {
      const order = await client.getPurchaseOrder(id);
      if (!order) {
        return {
          content: [{ type: 'text', text: `Purchase order ${id} not found` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(order, null, 2) }],
      };
    },
  },
  {
    name: 'list_purchase_orders',
    description: 'List purchase orders with filters',
    category: 'Purchase Orders',
    schema: z.object({
      pageNumber: z.coerce.number().int().positive().optional().describe('Page number'),
      pageSize: z.coerce.number().int().positive().optional().describe('Items per page'),
      includeImported: z.boolean().optional().describe('Include imported orders'),
      includeDeleted: z.boolean().optional().describe('Include deleted orders'),
      searchText: z.string().optional().describe('Search text filter'),
      vendors: z.array(z.string()).optional().describe('Filter by vendor IDs'),
      statuses: z.array(z.string()).optional().describe('Filter by statuses'),
    }),
    handler: async (args, client) => {
      const orders = await client.listPurchaseOrders(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(orders, null, 2) }],
      };
    },
  },

  // Health (2 tools)
  {
    name: 'health_check',
    description: 'Comprehensive health status of the server and API connection',
    category: 'Health',
    schema: z.object({}).optional(),
    handler: async (_args, client) => {
      const startTime = Date.now();
      const checks: Record<string, { status: 'ok' | 'error'; message?: string }> = {};

      try {
        await client.listProjects({ pageSize: 1 });
        checks.api = { status: 'ok' };
      } catch (err: any) {
        checks.api = { status: 'error', message: err.message || 'API connection failed' };
      }

      const responseTime = Date.now() - startTime;
      const overallStatus = Object.values(checks).every((c) => c.status === 'ok') ? 'healthy' : 'degraded';

      const healthReport = {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        responseTimeMs: responseTime,
        checks,
      };

      return {
        content: [{ type: 'text', text: JSON.stringify(healthReport, null, 2) }],
      };
    },
  },
  {
    name: 'server_status',
    description: 'Quick server status overview',
    category: 'Health',
    schema: z.object({}).optional(),
    handler: async (_args, _client) => {
      const status = {
        status: 'running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(status, null, 2) }],
      };
    },
  },
];

// ============================================================================
// Schema Utilities
// ============================================================================

function getSchemaDescription(schema: any, indent = 0): string {
  const spaces = ' '.repeat(indent);
  
  if (schema instanceof z.ZodObject as any) {
    const shape = schema.shape;
    const lines: string[] = [];
    
    for (const [key, value] of Object.entries(shape)) {
      const zodValue = value as any;
      const isOptional = zodValue instanceof (z.ZodOptional as any);
      const unwrapped = isOptional ? (zodValue as any)._def.innerType : zodValue;
      
      const reqMark = isOptional ? '' : '*';
      
      if (unwrapped instanceof z.ZodString) {
        lines.push(`${spaces}  ${key}${reqMark}: string`);
      } else if (unwrapped instanceof z.ZodNumber) {
        lines.push(`${spaces}  ${key}${reqMark}: number`);
      } else if (unwrapped instanceof z.ZodBoolean) {
        lines.push(`${spaces}  ${key}${reqMark}: boolean`);
      } else if (unwrapped instanceof z.ZodArray) {
        lines.push(`${spaces}  ${key}${reqMark}: array`);
      } else if (unwrapped instanceof z.ZodObject) {
        lines.push(`${spaces}  ${key}${reqMark}: object`);
        lines.push(getSchemaDescription(unwrapped, indent + 4));
      } else {
        lines.push(`${spaces}  ${key}${reqMark}: any`);
      }
    }
    
    return lines.join('\n');
  }
  
  return '';
}

// ============================================================================
// Client Configuration
// ============================================================================

async function createClient(useMock: boolean): Promise<DToolsClient> {
  // Dynamic import to avoid loading config at module initialization
  const { DToolsClient } = await import('../lib/dtools-client.js');
  
  if (useMock) {
    return new DToolsClient('http://localhost:3456', 'test-api-key');
  }
  
  const apiUrl = process.env.DTOOLS_API_URL;
  const apiKey = process.env.DTOOLS_API_KEY;
  
  if (!apiUrl || !apiKey) {
    console.error(color('red', 'Error: DTOOLS_API_URL and DTOOLS_API_KEY environment variables must be set'));
    console.error(color('yellow', 'Use --mock flag to use the mock API instead'));
    process.exit(1);
  }
  
  return new DToolsClient(apiUrl, apiKey);
}

// ============================================================================
// Command Handlers
// ============================================================================

async function listTools(): Promise<void> {
  printHeader('Available MCP Tools');
  
  const categories = [...new Set(tools.map((t) => t.category))];
  
  for (const category of categories) {
    console.log(color('bright', color('yellow', `\n${category}`)));
    console.log(color('yellow', '─'.repeat(40)));
    
    const categoryTools = tools.filter((t) => t.category === category);
    for (const tool of categoryTools) {
      console.log(`\n  ${color('bright', color('green', tool.name))}`);
      console.log(`  ${color('dim', tool.description)}`);
    }
  }
  
  console.log(`\n${color('cyan', `Total: ${tools.length} tools across ${categories.length} categories`)}\n`);
}

async function runTool(toolName: string, argsJson: string, useMock: boolean): Promise<void> {
  const tool = tools.find((t) => t.name === toolName);
  
  if (!tool) {
    printError(`Unknown tool: ${toolName}`);
    console.log(color('yellow', 'Run "list" to see available tools'));
    process.exit(1);
    return;
  }
  
  printHeader(`Running: ${toolName}`);
  printInfo(`Mode: ${useMock ? 'Mock API' : 'Real D-Tools API'}`);
  
  let args: any;
  try {
    args = argsJson ? JSON.parse(argsJson) : {};
  } catch (err: any) {
    printError(`Invalid JSON arguments: ${err.message}`);
    process.exit(1);
    return;
  }
  
  // Validate args against schema
  try {
    tool.schema.parse(args);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      printError('Validation failed:');
      err.errors.forEach((e: any) => {
        console.error(`  - ${e.path.join('.')}: ${e.message}`);
      });
      process.exit(1);
      return;
    }
    throw err;
  }
  
  const client = await createClient(useMock);
  
  try {
    const startTime = Date.now();
    const result = await tool.handler(args, client);
    const duration = Date.now() - startTime;
    
    console.log(color('cyan', '\n─'.repeat(60)));
    console.log(color('bright', 'Response:'));
    console.log(color('cyan', '─'.repeat(60)));
    
    for (const content of result.content) {
      if (content.type === 'text') {
        try {
          // Pretty print JSON if valid
          const parsed = JSON.parse(content.text);
          console.log(JSON.stringify(parsed, null, 2));
        } catch {
          console.log(content.text);
        }
      }
    }
    
    console.log(color('cyan', '─'.repeat(60)));
    printSuccess(`Completed in ${duration}ms`);
    
  } catch (err: any) {
    console.log(color('red', '─'.repeat(60)));
    printError(`Failed: ${err.message || String(err)}`);
    console.log(color('red', '─'.repeat(60)));
    process.exit(1);
  }
}

async function runInteractive(useMock: boolean): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  const ask = (prompt: string): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  };
  
  printHeader('Interactive Tool Tester');
  printInfo(`Mode: ${useMock ? 'Mock API' : 'Real D-Tools API'}`);
  
  try {
    // Show categories
    console.log(color('bright', '\nCategories:'));
    const categories = [...new Set(tools.map((t) => t.category))];
    categories.forEach((cat, idx) => {
      console.log(`  ${idx + 1}. ${cat}`);
    });
    
    const catInput = await ask(color('cyan', '\nSelect category (number): '));
    const catIdx = parseInt(catInput) - 1;
    
    if (catIdx < 0 || catIdx >= categories.length || isNaN(catIdx)) {
      printError('Invalid category');
      rl.close();
      return;
    }
    
    const selectedCategory = categories[catIdx];
    const categoryTools = tools.filter((t) => t.category === selectedCategory);
    
    // Show tools in category
    console.log(color('bright', `\n${selectedCategory} Tools:`));
    categoryTools.forEach((tool, idx) => {
      console.log(`  ${idx + 1}. ${tool.name}`);
      console.log(`     ${color('dim', tool.description)}`);
    });
    
    const toolInput = await ask(color('cyan', '\nSelect tool (number): '));
    const toolIdx = parseInt(toolInput) - 1;
    
    if (toolIdx < 0 || toolIdx >= categoryTools.length || isNaN(toolIdx)) {
      printError('Invalid tool');
      rl.close();
      return;
    }
    
    const selectedTool = categoryTools[toolIdx];
    
    // Show tool details
    console.log(color('cyan', '\n─'.repeat(60)));
    console.log(color('bright', `Tool: ${selectedTool.name}`));
    console.log(color('dim', selectedTool.description));
    console.log(color('cyan', '─'.repeat(60)));
    
    // Show schema
    console.log(color('bright', '\nExpected arguments (JSON):'));
    const schemaDesc = getSchemaDescription(selectedTool.schema);
    if (schemaDesc) {
      console.log(schemaDesc);
    } else {
      console.log(color('dim', '  (no arguments required)'));
    }
    
    // Get arguments
    const argsInput = await ask(color('cyan', '\nEnter arguments as JSON (or press Enter for empty): '));
    
    rl.close();
    
    // Run the tool
    await runTool(selectedTool.name, argsInput.trim(), useMock);
    
  } catch (err: any) {
    printError(`Interactive mode error: ${err.message}`);
    rl.close();
    process.exit(1);
  }
}

// ============================================================================
// Main CLI Entry Point
// ============================================================================

function showHelp(): void {
  console.log(`
${color('bright', 'MCP Tool Testing CLI')}

${color('bright', 'Usage:')}
  node dist/cli/test-tool.js <command> [options]

${color('bright', 'Commands:')}
  list                    List all available tools with descriptions
  run <tool> [args]       Run a specific tool with JSON arguments
  interactive             Start interactive mode to select and run tools

${color('bright', 'Options:')}
  --mock                  Use mock API at localhost:3456 instead of real D-Tools
  --help                  Show this help message

${color('bright', 'Examples:')}
  # List all tools
  npm run tool:list

  # Run a tool with the real D-Tools API
  npm run tool:run -- get_project '{"id": "proj-001"}'

  # Run a tool with the mock API
  npm run tool:run --mock -- list_projects

  # Interactive mode with mock API
  npm run tool:interactive -- --mock

${color('bright', 'Environment Variables:')}
  DTOOLS_API_URL          D-Tools API base URL (required without --mock)
  DTOOLS_API_KEY          D-Tools API key (required without --mock)
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  
  // Check for help
  if (args.includes('--help') || args.includes('-h') || args.length === 0) {
    showHelp();
    process.exit(0);
  }
  
  // Check for mock flag
  const useMock = args.includes('--mock');
  const filteredArgs = args.filter((a) => a !== '--mock');
  
  const command = filteredArgs[0];
  
  switch (command) {
    case 'list':
      await listTools();
      break;
      
    case 'run': {
      const toolName = filteredArgs[1];
      const toolArgs = filteredArgs[2] || '{}';
      
      if (!toolName) {
        printError('Tool name is required');
        console.log(color('yellow', 'Usage: run <tool-name> [json-args]'));
        process.exit(1);
      }
      
      await runTool(toolName, toolArgs, useMock);
      break;
    }
      
    case 'interactive':
      await runInteractive(useMock);
      break;
      
    default:
      printError(`Unknown command: ${command}`);
      showHelp();
      process.exit(1);
  }
}

main().catch((err) => {
  printError(`Fatal error: ${err.message || String(err)}`);
  process.exit(1);
});
