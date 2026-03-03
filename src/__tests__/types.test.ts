import { describe, it, expect } from 'vitest';
import type { Project, Client, Catalog, Task, ServiceOrder, PurchaseOrder } from '../types/dtools.js';
import type { ToolResponse, MCPContent } from '../types/mcp.js';

describe('Type Definitions', () => {
  describe('Project type', () => {
    it('should accept valid project data', () => {
      const project: Project = {
        id: 'test-id',
        name: 'Test Project',
        number: 'PROJ-001',
        description: 'A test project',
        clientId: 'client-123',
        status: 'InProgress',
        archived: false,
        items: [],
      };
      expect(project.id).toBe('test-id');
      expect(project.name).toBe('Test Project');
    });

    it('should accept minimal project data', () => {
      const project: Project = {
        id: 'minimal-id',
        name: 'Minimal Project',
      };
      expect(project.id).toBe('minimal-id');
    });
  });

  describe('Client type', () => {
    it('should accept valid client data', () => {
      const client: Client = {
        id: 'client-123',
        name: 'Test Client',
        email: 'test@example.com',
        phone: '+1234567890',
        company: 'Test Corp',
      };
      expect(client.name).toBe('Test Client');
    });
  });

  describe('Catalog type', () => {
    it('should accept valid catalog data', () => {
      const catalog: Catalog = {
        id: 'catalog-123',
        name: 'Test Product',
        manufacturer: 'Test Manufacturer',
        model: 'TM-100',
        cost: 100,
        price: 150,
      };
      expect(catalog.name).toBe('Test Product');
    });
  });

  describe('Task type', () => {
    it('should accept valid task data', () => {
      const task: Task = {
        id: 'task-123',
        projectId: 'proj-123',
        name: 'Test Task',
        status: 'Open',
        assignee: 'user@example.com',
      };
      expect(task.name).toBe('Test Task');
    });
  });

  describe('ToolResponse type', () => {
    it('should accept valid tool response', () => {
      const response: ToolResponse = {
        content: [
          {
            type: 'text',
            text: 'Test response',
          },
        ],
      };
      expect(response.content).toHaveLength(1);
      expect(response.content[0].type).toBe('text');
    });
  });

  describe('MCPContent type', () => {
    it('should accept text content', () => {
      const content: MCPContent = {
        type: 'text',
        text: 'Hello world',
      };
      expect(content.type).toBe('text');
    });
  });
});
