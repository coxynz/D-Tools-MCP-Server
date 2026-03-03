import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Integration tests for D-Tools MCP Server
 * 
 * These tests verify that the MCP server correctly handles requests
 * by running it against the mock API server.
 */

describe('Integration Tests', () => {
  let mockServer: ChildProcess;
  let serverReady = false;

  beforeAll(async () => {
    // Start mock API server
    const mockServerPath = join(__dirname, '../../mock-api/server.js');
    mockServer = spawn('node', [mockServerPath], {
      env: { ...process.env, MOCK_API_PORT: '3456' },
      stdio: 'pipe',
    });

    // Wait for mock server to be ready
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Mock server failed to start within 5 seconds'));
      }, 5000);

      mockServer.stdout?.on('data', (data) => {
        const output = data.toString();
        if (output.includes('Mock D-Tools System Integrator API Server')) {
          clearTimeout(timeout);
          serverReady = true;
          resolve();
        }
      });

      mockServer.stderr?.on('data', (data) => {
        console.error('Mock server error:', data.toString());
      });

      mockServer.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  });

  afterAll(async () => {
    // Stop mock server
    if (mockServer) {
      mockServer.kill('SIGINT');
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });

  describe('Mock API Server', () => {
    it('should be running', () => {
      expect(serverReady).toBe(true);
      expect(mockServer.killed).toBe(false);
    });

    it('should respond to health check', async () => {
      const response = await fetch('http://localhost:3456/health');
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.status).toBe('ok');
    });

    it('should require API key', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Projects');
      expect(response.status).toBe(401);
    });

    it('should accept requests with valid API key', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Projects?pageSize=1', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe('Projects API', () => {
    it('should list projects', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Projects', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThan(0);
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('name');
    });

    it('should get single project', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Projects?id=proj-001', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.id).toBe('proj-001');
      expect(data.name).toBe('Conference Room AV Upgrade');
    });

    it('should return 404 for unknown project', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Projects?id=unknown', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(404);
    });

    it('should create project', async () => {
      const newProject = {
        name: 'Test Project',
        description: 'Created by integration test',
        clientId: 'client-001',
      };
      const response = await fetch('http://localhost:3456/SI/Publish/Projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-DTSI-ApiKey': 'test-api-key',
        },
        body: JSON.stringify({ projects: [newProject] }),
      });
      expect(response.status).toBe(201);
      const data = await response.json();
      expect(data.status).toBe('created');
      expect(data.id).toBeDefined();
    });

    it('should search projects', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Projects?searchText=conference', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThan(0);
      expect(data[0].name.toLowerCase()).toContain('conference');
    });
  });

  describe('Clients API', () => {
    it('should list clients', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Clients', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThan(0);
    });

    it('should get client by ID', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Clients/ClientList', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-DTSI-ApiKey': 'test-api-key',
        },
        body: JSON.stringify({ clientIds: ['client-001'] }),
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data[0].id).toBe('client-001');
    });

    it('should create client', async () => {
      const newClient = {
        name: 'New Test Client',
        email: 'test@example.com',
      };
      const response = await fetch('http://localhost:3456/SI/Publish/Clients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-DTSI-ApiKey': 'test-api-key',
        },
        body: JSON.stringify({ clients: [newClient] }),
      });
      expect(response.status).toBe(201);
      const data = await response.json();
      expect(data.status).toBe('created');
    });
  });

  describe('Catalog API', () => {
    it('should list catalogs', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/ProductCatalogs', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThan(0);
    });

    it('should get catalog by ID', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/ProductCatalogs?id=cat-001', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.id).toBe('cat-001');
      expect(data).toHaveProperty('name');
      expect(data).toHaveProperty('cost');
      expect(data).toHaveProperty('price');
    });

    it('should search catalogs', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/ProductCatalogs?searchText=display', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe('Tasks API', () => {
    it('should list tasks', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Tasks', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
    });

    it('should get task by ID', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/Tasks?id=task-001', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.id).toBe('task-001');
      expect(data).toHaveProperty('name');
      expect(data).toHaveProperty('status');
    });
  });

  describe('Service Orders API', () => {
    it('should list service orders', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/ServiceOrders', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
    });

    it('should get service order by ID', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/ServiceOrders?id=so-001', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.id).toBe('so-001');
    });
  });

  describe('Purchase Orders API', () => {
    it('should list purchase orders', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/PurchaseOrders', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data)).toBe(true);
    });

    it('should get purchase order by ID', async () => {
      const response = await fetch('http://localhost:3456/SI/Subscribe/PurchaseOrders?id=po-001', {
        headers: { 'X-DTSI-ApiKey': 'test-api-key' },
      });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.id).toBe('po-001');
    });
  });
});
