import { describe, it, expect } from 'vitest';
import {
  handleProjectEvent,
  handleClientEvent,
  handleCatalogEvent,
  handleTaskEvent,
  handleServiceOrderEvent,
  handlePurchaseOrderEvent,
  handleUnknownEvent,
  getWebhookHandlers,
} from '../lib/webhook-handlers.js';

describe('Webhook Handlers', () => {
  describe('handleProjectEvent', () => {
    it('should handle project.created event', async () => {
      const payload = {
        event: 'project.created',
        projectId: 'proj-123',
        data: { name: 'New Project' },
      };
      await expect(handleProjectEvent(payload)).resolves.not.toThrow();
    });

    it('should handle project.updated event', async () => {
      const payload = {
        event: 'project.updated',
        projectId: 'proj-123',
        data: { changes: ['name'] },
      };
      await expect(handleProjectEvent(payload)).resolves.not.toThrow();
    });

    it('should handle unknown project event', async () => {
      const payload = {
        event: 'project.unknown',
        projectId: 'proj-123',
      };
      await expect(handleProjectEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('handleClientEvent', () => {
    it('should handle client.created event', async () => {
      const payload = {
        event: 'client.created',
        clientId: 'client-123',
        data: { name: 'New Client' },
      };
      await expect(handleClientEvent(payload)).resolves.not.toThrow();
    });

    it('should handle unknown client event', async () => {
      const payload = {
        event: 'client.unknown',
        clientId: 'client-123',
      };
      await expect(handleClientEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('handleCatalogEvent', () => {
    it('should handle catalog.updated event', async () => {
      const payload = {
        event: 'catalog.updated',
        catalogId: 'cat-123',
        data: { products: [] },
      };
      await expect(handleCatalogEvent(payload)).resolves.not.toThrow();
    });

    it('should handle unknown catalog event', async () => {
      const payload = {
        event: 'catalog.unknown',
        catalogId: 'cat-123',
      };
      await expect(handleCatalogEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('handleTaskEvent', () => {
    it('should handle task.created event', async () => {
      const payload = {
        event: 'task.created',
        taskId: 'task-123',
        projectId: 'proj-123',
        data: { name: 'New Task' },
      };
      await expect(handleTaskEvent(payload)).resolves.not.toThrow();
    });

    it('should handle task.completed event', async () => {
      const payload = {
        event: 'task.completed',
        taskId: 'task-123',
        projectId: 'proj-123',
      };
      await expect(handleTaskEvent(payload)).resolves.not.toThrow();
    });

    it('should handle unknown task event', async () => {
      const payload = {
        event: 'task.unknown',
        taskId: 'task-123',
        projectId: 'proj-123',
      };
      await expect(handleTaskEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('handleServiceOrderEvent', () => {
    it('should handle serviceOrder.created event', async () => {
      const payload = {
        event: 'serviceOrder.created',
        orderId: 'so-123',
        projectId: 'proj-123',
      };
      await expect(handleServiceOrderEvent(payload)).resolves.not.toThrow();
    });

    it('should handle unknown service order event', async () => {
      const payload = {
        event: 'serviceOrder.unknown',
        orderId: 'so-123',
        projectId: 'proj-123',
      };
      await expect(handleServiceOrderEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('handlePurchaseOrderEvent', () => {
    it('should handle purchaseOrder.created event', async () => {
      const payload = {
        event: 'purchaseOrder.created',
        orderId: 'po-123',
        data: { vendorId: 'vendor-123' },
      };
      await expect(handlePurchaseOrderEvent(payload)).resolves.not.toThrow();
    });

    it('should handle unknown purchase order event', async () => {
      const payload = {
        event: 'purchaseOrder.unknown',
        orderId: 'po-123',
      };
      await expect(handlePurchaseOrderEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('handleUnknownEvent', () => {
    it('should handle unknown events gracefully', async () => {
      const payload = {
        event: 'unknown.event',
        data: {},
      };
      await expect(handleUnknownEvent(payload)).resolves.not.toThrow();
    });
  });

  describe('getWebhookHandlers', () => {
    it('should return handlers object', () => {
      const handlers = getWebhookHandlers();
      expect(handlers).toBeDefined();
      expect(typeof handlers).toBe('object');
    });

    it('should have project event handlers', () => {
      const handlers = getWebhookHandlers();
      expect(handlers['project.created']).toBeDefined();
      expect(handlers['project.updated']).toBeDefined();
    });

    it('should have client event handlers', () => {
      const handlers = getWebhookHandlers();
      expect(handlers['client.created']).toBeDefined();
    });

    it('should have task event handlers', () => {
      const handlers = getWebhookHandlers();
      expect(handlers['task.created']).toBeDefined();
      expect(handlers['task.completed']).toBeDefined();
    });
  });
});
