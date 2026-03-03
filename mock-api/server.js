#!/usr/bin/env node
/**
 * Mock D-Tools System Integrator API Server
 * 
 * This server simulates the D-Tools SI API for testing purposes.
 * It implements all endpoints used by the MCP server with realistic
 * responses and behaviors.
 */

import http from 'http';
import url from 'url';

const __dirname = import.meta.dirname;

// Mock data stores
const data = {
  projects: new Map(),
  clients: new Map(),
  catalogs: new Map(),
  tasks: new Map(),
  serviceOrders: new Map(),
  purchaseOrders: new Map(),
};

// Initialize with sample data
function initializeData() {
  // Sample projects
  data.projects.set('proj-001', {
    id: 'proj-001',
    number: '2024-001',
    name: 'Conference Room AV Upgrade',
    description: 'Complete AV system upgrade for main conference room',
    clientId: 'client-001',
    status: 'InProgress',
    archived: false,
    items: [
      { id: 'item-001', productId: 'prod-001', quantity: 2, cost: 2500, price: 3500, name: '4K Display', category: 'Displays' },
      { id: 'item-002', productId: 'prod-002', quantity: 1, cost: 1200, price: 1800, name: 'Video Bar', category: 'Cameras' },
    ],
  });

  data.projects.set('proj-002', {
    id: 'proj-002',
    number: '2024-002',
    name: 'Boardroom Installation',
    description: 'New AV installation for executive boardroom',
    clientId: 'client-002',
    status: 'Draft',
    archived: false,
    items: [],
  });

  // Sample clients
  data.clients.set('client-001', {
    id: 'client-001',
    name: 'Acme Corporation',
    email: 'facilities@acme.com',
    phone: '+1-555-0100',
    company: 'Acme Corp',
    address: '123 Business St, City, State 12345',
  });

  data.clients.set('client-002', {
    id: 'client-002',
    name: 'TechStart Inc',
    email: 'admin@techstart.io',
    phone: '+1-555-0200',
    company: 'TechStart',
    address: '456 Innovation Ave, City, State 12345',
  });

  // Sample catalog items
  data.catalogs.set('cat-001', {
    id: 'cat-001',
    name: 'Professional 4K Display 65"',
    description: '65-inch 4K UHD display with HDR',
    manufacturer: 'DisplayTech',
    model: 'DT-65PRO',
    category: 'Displays',
    cost: 1200,
    price: 1800,
  });

  data.catalogs.set('cat-002', {
    id: 'cat-002',
    name: 'All-in-One Video Bar',
    description: '4K camera with integrated speakers and mic',
    manufacturer: 'MeetTech',
    model: 'VB-4K',
    category: 'Cameras',
    cost: 800,
    price: 1200,
  });

  // Sample tasks
  data.tasks.set('task-001', {
    id: 'task-001',
    projectId: 'proj-001',
    name: 'Site Survey',
    description: 'Initial site assessment and measurements',
    status: 'Completed',
    assignee: 'tech@company.com',
    dueDate: '2024-01-15',
  });

  // Sample service orders
  data.serviceOrders.set('so-001', {
    id: 'so-001',
    projectId: 'proj-001',
    clientId: 'client-001',
    name: 'Installation Support',
    description: 'On-site support during installation',
    status: 'Open',
    dueDate: '2024-02-01',
    items: [],
  });

  // Sample purchase orders
  data.purchaseOrders.set('po-001', {
    id: 'po-001',
    vendorId: 'vendor-001',
    number: 'PO-2024-001',
    status: 'Approved',
    date: '2024-01-10',
    items: [
      { id: 'poi-001', productId: 'cat-001', quantity: 2, cost: 1200 },
    ],
  });
}

// Parse request body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

// Send JSON response
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data, null, 2));
}

// Validate API key
function validateAuth(req, res) {
  const apiKey = req.headers['x-dtsi-apikey'];
  if (!apiKey || apiKey !== 'test-api-key') {
    sendJSON(res, 401, { error: 'Unauthorized', message: 'Invalid or missing API key' });
    return false;
  }
  return true;
}

// Request logging
function logRequest(req, statusCode, duration) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url} - ${statusCode} (${duration}ms)`);
}

// Router
async function handleRequest(req, res) {
  const startTime = Date.now();
  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname;
  const query = parsedUrl.query;

  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-DTSI-ApiKey');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // Validate auth (except for health endpoint)
  if (!path.includes('/health')) {
    if (!validateAuth(req, res)) {
      logRequest(req, 401, Date.now() - startTime);
      return;
    }
  }

  const body = await parseBody(req);

  try {
    // Projects endpoints
    if (path === '/SI/Subscribe/Projects') {
      if (req.method === 'GET') {
        if (query.id) {
          // Get single project
          const project = data.projects.get(query.id);
          if (project) {
            // Simulate change order if coNumber provided
            if (query.coNumber) {
              project.coNumber = query.coNumber;
            }
            sendJSON(res, 200, project);
          } else {
            sendJSON(res, 404, { error: 'Project not found' });
          }
        } else {
          // List projects with filtering
          let projects = Array.from(data.projects.values());
          if (query.searchText) {
            const search = query.searchText.toLowerCase();
            projects = projects.filter(p => 
              p.name.toLowerCase().includes(search) || 
              p.description?.toLowerCase().includes(search)
            );
          }
          if (query.includeArchived === 'false') {
            projects = projects.filter(p => !p.archived);
          }
          // Pagination
          const page = parseInt(query.pageNumber) || 1;
          const pageSize = parseInt(query.pageSize) || 50;
          const start = (page - 1) * pageSize;
          const paginated = projects.slice(start, start + pageSize);
          sendJSON(res, 200, paginated);
        }
      }
      return;
    }

    if (path === '/SI/Publish/Projects') {
      if (req.method === 'POST') {
        // Create project
        const project = body.projects?.[0];
        if (project) {
          if (!project.id) {
            project.id = `proj-${Date.now()}`;
          }
          data.projects.set(project.id, project);
          sendJSON(res, 201, { id: project.id, status: 'created' });
        } else {
          sendJSON(res, 400, { error: 'Invalid project data' });
        }
      }
      return;
    }

    if (path === '/SI/Publish/Projects/Update') {
      if (req.method === 'POST') {
        const project = body.projects?.[0];
        if (project?.id && data.projects.has(project.id)) {
          data.projects.set(project.id, { ...data.projects.get(project.id), ...project });
          sendJSON(res, 200, { id: project.id, status: 'updated' });
        } else {
          sendJSON(res, 404, { error: 'Project not found' });
        }
      }
      return;
    }

    if (path === '/SI/Publish/Projects/ArchiveProjects') {
      if (req.method === 'POST') {
        const ids = body.projectIds || [];
        ids.forEach(id => {
          const project = data.projects.get(id);
          if (project) project.archived = true;
        });
        sendJSON(res, 200, { archived: ids });
      }
      return;
    }

    if (path === '/SI/Publish/Projects/UnarchiveProjects') {
      if (req.method === 'POST') {
        const ids = body.projectIds || [];
        ids.forEach(id => {
          const project = data.projects.get(id);
          if (project) project.archived = false;
        });
        sendJSON(res, 200, { unarchived: ids });
      }
      return;
    }

    // Clients endpoints
    if (path === '/SI/Subscribe/Clients') {
      if (req.method === 'GET') {
        let clients = Array.from(data.clients.values());
        if (query.searchText) {
          const search = query.searchText.toLowerCase();
          clients = clients.filter(c => c.name.toLowerCase().includes(search));
        }
        const page = parseInt(query.pageNumber) || 1;
        const pageSize = parseInt(query.pageSize) || 50;
        const start = (page - 1) * pageSize;
        sendJSON(res, 200, clients.slice(start, start + pageSize));
      }
      return;
    }

    if (path === '/SI/Subscribe/Clients/ClientList') {
      if (req.method === 'POST') {
        const ids = body.clientIds || [];
        const clients = ids.map(id => data.clients.get(id)).filter(Boolean);
        sendJSON(res, 200, clients);
      }
      return;
    }

    if (path === '/SI/Publish/Clients') {
      if (req.method === 'POST') {
        const client = body.clients?.[0];
        if (client) {
          if (!client.id) client.id = `client-${Date.now()}`;
          data.clients.set(client.id, client);
          sendJSON(res, 201, { id: client.id, status: 'created' });
        } else {
          sendJSON(res, 400, { error: 'Invalid client data' });
        }
      }
      return;
    }

    if (path === '/SI/Publish/Clients/Update') {
      if (req.method === 'POST') {
        const client = body.clients?.[0];
        if (client?.id && data.clients.has(client.id)) {
          data.clients.set(client.id, { ...data.clients.get(client.id), ...client });
          sendJSON(res, 200, { id: client.id, status: 'updated' });
        } else {
          sendJSON(res, 404, { error: 'Client not found' });
        }
      }
      return;
    }

    // Catalog endpoints
    if (path === '/SI/Subscribe/ProductCatalogs') {
      if (req.method === 'GET') {
        if (query.id) {
          const catalog = data.catalogs.get(query.id);
          if (catalog) {
            sendJSON(res, 200, catalog);
          } else {
            sendJSON(res, 404, { error: 'Catalog not found' });
          }
        } else {
          let catalogs = Array.from(data.catalogs.values());
          if (query.searchText) {
            const search = query.searchText.toLowerCase();
            catalogs = catalogs.filter(c => 
              c.name.toLowerCase().includes(search) ||
              c.manufacturer?.toLowerCase().includes(search)
            );
          }
          sendJSON(res, 200, catalogs);
        }
      }
      return;
    }

    // Tasks endpoints
    if (path === '/SI/Subscribe/Tasks') {
      if (req.method === 'GET') {
        if (query.id) {
          const task = data.tasks.get(query.id);
          if (task) {
            sendJSON(res, 200, task);
          } else {
            sendJSON(res, 404, { error: 'Task not found' });
          }
        } else {
          let tasks = Array.from(data.tasks.values());
          if (query.projectId) {
            tasks = tasks.filter(t => t.projectId === query.projectId);
          }
          sendJSON(res, 200, tasks);
        }
      }
      return;
    }

    if (path === '/SI/Publish/Task') {
      if (req.method === 'POST') {
        const task = body.tasks?.[0];
        if (task) {
          if (!task.id) task.id = `task-${Date.now()}`;
          data.tasks.set(task.id, task);
          sendJSON(res, 201, { id: task.id, status: 'created' });
        } else {
          sendJSON(res, 400, { error: 'Invalid task data' });
        }
      }
      return;
    }

    if (path === '/SI/Publish/UpdateTask') {
      if (req.method === 'POST') {
        const task = body.tasks?.[0];
        if (task?.id && data.tasks.has(task.id)) {
          data.tasks.set(task.id, { ...data.tasks.get(task.id), ...task });
          sendJSON(res, 200, { id: task.id, status: 'updated' });
        } else {
          sendJSON(res, 404, { error: 'Task not found' });
        }
      }
      return;
    }

    // Service Orders endpoints
    if (path === '/SI/Subscribe/ServiceOrders') {
      if (req.method === 'GET') {
        if (query.id) {
          const order = data.serviceOrders.get(query.id);
          if (order) {
            sendJSON(res, 200, order);
          } else {
            sendJSON(res, 404, { error: 'Service order not found' });
          }
        } else {
          let orders = Array.from(data.serviceOrders.values());
          if (query.projectId) {
            orders = orders.filter(o => o.projectId === query.projectId);
          }
          sendJSON(res, 200, orders);
        }
      }
      return;
    }

    if (path === '/SI/Publish/ServiceOrder') {
      if (req.method === 'POST') {
        const order = body.serviceOrders?.[0];
        if (order) {
          if (!order.id) order.id = `so-${Date.now()}`;
          data.serviceOrders.set(order.id, order);
          sendJSON(res, 201, { id: order.id, status: 'created' });
        } else {
          sendJSON(res, 400, { error: 'Invalid service order data' });
        }
      }
      return;
    }

    // Purchase Orders endpoints
    if (path === '/SI/Subscribe/PurchaseOrders') {
      if (req.method === 'GET') {
        if (query.id) {
          const order = data.purchaseOrders.get(query.id);
          if (order) {
            sendJSON(res, 200, order);
          } else {
            sendJSON(res, 404, { error: 'Purchase order not found' });
          }
        } else {
          let orders = Array.from(data.purchaseOrders.values());
          if (query.status) {
            orders = orders.filter(o => o.status === query.status);
          }
          sendJSON(res, 200, orders);
        }
      }
      return;
    }

    // Health endpoint
    if (path === '/health') {
      sendJSON(res, 200, { status: 'ok', timestamp: new Date().toISOString() });
      return;
    }

    // 404 for unknown paths
    sendJSON(res, 404, { error: 'Not found', path });

  } catch (error) {
    console.error('Error handling request:', error);
    sendJSON(res, 500, { error: 'Internal server error', message: error.message });
  }

  logRequest(req, res.statusCode, Date.now() - startTime);
}

// Start server
const PORT = process.env.MOCK_API_PORT || 3456;

initializeData();

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║     Mock D-Tools System Integrator API Server              ║
║                                                            ║
║  Running on: http://localhost:${PORT}                        ║
║  API Key:    test-api-key                                  ║
║                                                            ║
║  Available endpoints:                                      ║
║  • /SI/Subscribe/Projects          (GET)                   ║
║  • /SI/Publish/Projects            (POST)                  ║
║  • /SI/Subscribe/Clients           (GET)                   ║
║  • /SI/Subscribe/ProductCatalogs   (GET)                   ║
║  • /SI/Subscribe/Tasks             (GET)                   ║
║  • /SI/Subscribe/ServiceOrders     (GET)                   ║
║  • /SI/Subscribe/PurchaseOrders    (GET)                   ║
║  • /health                         (GET)                   ║
║                                                            ║
║  Press Ctrl+C to stop                                      ║
╚════════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\nShutting down mock server...');
  server.close(() => {
    console.log('Mock server stopped');
    process.exit(0);
  });
});
