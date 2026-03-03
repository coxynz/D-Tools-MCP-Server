import { describe, it, expect } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerHealthTools } from '../tools/health.js';

describe('Health Tools', () => {
  describe('registerHealthTools', () => {
    it('should register health tools without error', () => {
      const server = new McpServer({ name: 'test', version: '1.0.0' });
      expect(() => registerHealthTools(server)).not.toThrow();
    });
  });

  // Note: Full integration tests would require mocking the MCP server
  // and the D-Tools API client, which is complex. These are basic
  // registration tests to ensure the module loads correctly.
});
