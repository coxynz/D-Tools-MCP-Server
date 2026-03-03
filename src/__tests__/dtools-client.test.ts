import { describe, it, expect, beforeEach } from 'vitest';
import { DToolsClient, PaginationOptions } from '../lib/dtools-client.js';

describe('DToolsClient', () => {
  let client: DToolsClient;

  beforeEach(() => {
    client = new DToolsClient('https://api.test.d-tools.com', 'test-api-key');
  });

  describe('constructor', () => {
    it('should create a client instance', () => {
      expect(client).toBeDefined();
      expect(client).toBeInstanceOf(DToolsClient);
    });
  });

  describe('PaginationOptions interface', () => {
    it('should accept pagination options', () => {
      const options: PaginationOptions = {
        pageNumber: 1,
        pageSize: 50,
        includeArchived: false,
        searchText: 'test',
      };
      expect(options.pageNumber).toBe(1);
      expect(options.pageSize).toBe(50);
    });

    it('should work with empty options', () => {
      const options: PaginationOptions = {};
      expect(options).toEqual({});
    });
  });

  describe('Project methods', () => {
    it('should have getProject method', () => {
      expect(typeof client.getProject).toBe('function');
    });

    it('should have listProjects method', () => {
      expect(typeof client.listProjects).toBe('function');
    });

    it('should have createProject method', () => {
      expect(typeof client.createProject).toBe('function');
    });

    it('should have updateProject method', () => {
      expect(typeof client.updateProject).toBe('function');
    });
  });

  describe('Client methods', () => {
    it('should have getClient method', () => {
      expect(typeof client.getClient).toBe('function');
    });

    it('should have listClients method', () => {
      expect(typeof client.listClients).toBe('function');
    });
  });

  describe('Catalog methods', () => {
    it('should have getCatalog method', () => {
      expect(typeof client.getCatalog).toBe('function');
    });

    it('should have searchProducts method', () => {
      expect(typeof client.searchProducts).toBe('function');
    });
  });

  describe('Task methods', () => {
    it('should have getTask method', () => {
      expect(typeof client.getTask).toBe('function');
    });

    it('should have listTasks method', () => {
      expect(typeof client.listTasks).toBe('function');
    });
  });
});
