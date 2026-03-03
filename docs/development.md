---
layout: default
title: Development
nav_order: 7
description: "Development guide for contributing to PAVS D-Tools MCP server"
permalink: /development
---

# Development Guide
{: .no_toc }

Guide for contributing to and extending the PAVS D-Tools MCP server.
{: .fs-6 .fw-300 }

## Table of Contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Architecture Overview

```
pavs-dtools-mcp/
├── src/
│   ├── index.ts              # Entry point, server setup
│   ├── config.ts             # Environment configuration
│   ├── logger.ts             # Pino logging setup
│   ├── lib/
│   │   ├── auth.ts           # Authentication utilities
│   │   ├── dtools-client.ts  # D-Tools API client
│   │   ├── errors.ts         # Error handling
│   │   ├── rate-limiter.ts   # Rate limiting
│   │   ├── request-context.ts # Request tracing
│   │   ├── webhook-handlers.ts # Webhook event handlers
│   │   └── webhook-server.ts # HTTP webhook server
│   ├── tools/
│   │   ├── catalogs.ts       # Catalog tools
│   │   ├── clients.ts        # Client tools
│   │   ├── health.ts         # Health check tools
│   │   ├── projects.ts       # Project tools
│   │   ├── purchase-orders.ts # Purchase order tools
│   │   ├── service-orders.ts # Service order tools
│   │   └── tasks.ts          # Task tools
│   ├── types/
│   │   ├── dtools.ts         # D-Tools type definitions
│   │   └── mcp.ts            # MCP type definitions
│   └── __tests__/            # Test files
├── docs/                     # Documentation (GitHub Pages)
├── mock-api/                 # Mock API for testing
├── dist/                     # Compiled JavaScript
├── .env.example              # Example environment
├── package.json              # Dependencies
└── tsconfig.json             # TypeScript configuration
```

---

## Development Setup

### Prerequisites

- Node.js ≥ 18
- npm ≥ 9
- Git

### Initial Setup

```bash
# Fork and clone
git clone https://github.com/YOUR_USERNAME/pavs-dtools-mcp.git
cd pavs-dtools-mcp

# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env with test credentials

# Build
npm run build

# Run tests
npm run test:run
```

---

## Development Workflow

### 1. Create a Branch

```bash
git checkout -b feature/my-new-feature
# or
git checkout -b fix/bug-description
```

### 2. Make Changes

Edit source files in `src/`. Key patterns:

- **Tools** go in `src/tools/`
- **Library code** goes in `src/lib/`
- **Tests** go in `src/__tests__/` with `.test.ts` suffix

### 3. Test Changes

```bash
# Run linting
npm run lint

# Run tests
npm run test:run

# Run with coverage
npm run test:coverage

# Build
npm run build
```

### 4. Format Code

```bash
npm run format
```

### 5. Commit

Follow conventional commits:

```bash
# Feature
git commit -m "feat: add project analytics tool"

# Bug fix
git commit -m "fix: handle null client response"

# Documentation
git commit -m "docs: update API reference"

# Tests
git commit -m "test: add coverage for error cases"

# Refactor
git commit -m "refactor: extract validation logic"
```

---

## Adding a New Tool

### Step 1: Identify the Category

Choose the appropriate tool file in `src/tools/`:

- `projects.ts` - Project-related tools
- `clients.ts` - Client-related tools
- `catalogs.ts` - Catalog-related tools
- `tasks.ts` - Task-related tools
- `service-orders.ts` - Service order tools
- `purchase-orders.ts` - Purchase order tools
- `health.ts` - Health/monitoring tools

### Step 2: Add the Tool

```typescript
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { ToolResponse } from '../types/mcp.js';

export function registerProjectTools(server: McpServer): void {
  // Existing tools...

  // Add your new tool
  server.tool(
    'my_new_tool',                    // Tool name (snake_case)
    z.object({                        // Zod validation schema
      id: z.string().min(1),
      optional_param: z.number().optional(),
    }),
    async (args): Promise<ToolResponse> => {
      try {
        // Call the API client
        const result = await client.someMethod(args);

        // Return success response
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (err: any) {
        // Log error
        logger.error({ err }, 'Tool execution failed');

        // Return error response
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );
}
```

### Step 3: Add API Client Method (if needed)

```typescript
// In src/lib/dtools-client.ts

async someMethod(args: { id: string; optional_param?: number }): Promise<unknown> {
  const response = await this.http.get('/SI/Subscribe/SomeEndpoint', {
    params: args,
  });
  return response.data;
}
```

### Step 4: Add Type Definitions (if needed)

```typescript
// In src/types/dtools.ts

export interface NewEntity {
  id: string;
  name: string;
  // ... other fields
}
```

### Step 5: Add Tests

```typescript
// In src/__tests__/new-tool.test.ts

import { describe, it, expect, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerProjectTools } from '../tools/projects.js';

describe('My New Tool', () => {
  it('should execute successfully', async () => {
    const server = new McpServer({ name: 'test', version: '1.0.0' });
    registerProjectTools(server);

    // Test tool registration
    expect(server._registeredTools.has('my_new_tool')).toBe(true);
  });
});
```

### Step 6: Update Documentation

Update relevant documentation files in `docs/`:

- `tools.md` - Add tool reference
- `api-reference.md` - Add API documentation (if new endpoints)

---

## Code Style

### TypeScript Guidelines

- Use **strict mode** (enabled in tsconfig.json)
- Prefer `interface` over `type` for object shapes
- Use explicit return types for public functions
- Avoid `any` - use `unknown` with type guards

### Naming Conventions

| Type | Convention | Example |
|:-----|:-----------|:--------|
| Functions | camelCase | `getProject`, `registerTools` |
| Classes | PascalCase | `DToolsClient`, `RateLimiter` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRIES`, `API_VERSION` |
| Tool names | snake_case | `get_project`, `create_client` |
| Files | kebab-case | `dtools-client.ts`, `rate-limiter.ts` |

### JSDoc Comments

Add JSDoc to all public APIs:

```typescript
/**
 * Register project-related tools with the MCP server.
 *
 * These tools expose comprehensive workflows for project management within
 * D-Tools System Integrator, including:
 * - Project CRUD operations (create, read, update, archive)
 * - Project analytics (profitability analysis, equipment summaries)
 *
 * @param server - The MCP server instance to register tools with
 * @example
 * ```typescript
 * const server = new McpServer({ name: 'my-server', version: '1.0.0' });
 * registerProjectTools(server);
 * ```
 */
export function registerProjectTools(server: McpServer): void {
  // Implementation
}
```

---

## Testing Patterns

### Unit Test Structure

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { myFunction } from '../lib/my-module.js';

describe('My Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('myFunction', () => {
    it('should return expected result for valid input', () => {
      const result = myFunction('valid-input');
      expect(result).toBe('expected-output');
    });

    it('should throw error for invalid input', () => {
      expect(() => myFunction('')).toThrow('Input required');
    });

    it('should handle edge cases', () => {
      const result = myFunction(null as any);
      expect(result).toBeNull();
    });
  });
});
```

### Mocking

```typescript
import { vi } from 'vitest';

// Mock a module
vi.mock('../lib/dtools-client.js', () => ({
  default: {
    getProject: vi.fn(),
    listProjects: vi.fn(),
  },
}));

// Mock implementation
import client from '../lib/dtools-client.js';

vi.mocked(client.getProject).mockResolvedValue({
  id: 'proj-001',
  name: 'Test Project',
});
```

### Integration Test Pattern

```typescript
describe('Integration', () => {
  it('should complete full workflow', async () => {
    // Setup mock API response
    mockApi.get('/SI/Subscribe/Projects')
      .reply(200, [{ id: 'proj-001', name: 'Test' }]);

    // Execute
    const result = await client.listProjects();

    // Assert
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Test');
  });
});
```

---

## Error Handling

### Custom Error Classes

```typescript
// In src/lib/errors.ts

export class DToolsError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'DToolsError';
  }
}

export class ValidationError extends DToolsError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR', 400);
  }
}
```

### Error Handling in Tools

```typescript
async (args): Promise<ToolResponse> => {
  try {
    const result = await client.someMethod(args);
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  } catch (err) {
    // Log full error for debugging
    logger.error({ err, args }, 'Tool execution failed');

    // Return user-friendly error
    if (err instanceof DToolsError) {
      return {
        content: [{ type: 'text', text: `Error (${err.code}): ${err.message}` }],
      };
    }

    // Generic error fallback
    return {
      content: [{ type: 'text', text: 'An unexpected error occurred' }],
    };
  }
}
```

---

## Logging

### Logger Usage

```typescript
import logger from '../logger.js';

// Different log levels
logger.trace({ detail: 'value' }, 'Trace message');
logger.debug({ state: 'data' }, 'Debug message');
logger.info('Information message');
logger.warn({ warning: 'data' }, 'Warning message');
logger.error({ err }, 'Error occurred');
logger.fatal({ err }, 'Fatal error');

// Structured logging
logger.info({
  projectId: 'proj-001',
  userId: 'user-123',
  action: 'create_project',
}, 'Project created');
```

---

## Performance Considerations

### Caching

Consider caching for frequently accessed, rarely changing data:

```typescript
const cache = new Map<string, { data: unknown; expiry: number }>();

async function getCached(key: string, ttlMs: number): Promise<unknown> {
  const cached = cache.get(key);
  if (cached && cached.expiry > Date.now()) {
    return cached.data;
  }

  const data = await fetchData(key);
  cache.set(key, { data, expiry: Date.now() + ttlMs });
  return data;
}
```

### Pagination

Always implement pagination for list endpoints:

```typescript
async function* listAllProjects(): AsyncGenerator<Project> {
  let page = 1;
  while (true) {
    const projects = await client.listProjects({ pageNumber: page, pageSize: 100 });
    if (projects.length === 0) break;
    yield* projects;
    page++;
  }
}
```

---

## Release Process

### Version Bumping

1. Update version in `package.json`:
   ```json
   { "version": "1.1.0" }
   ```

2. Update `CHANGELOG.md`:
   ```markdown
   ## [1.1.0] - 2024-01-15
   
   ### Added
   - New feature X
   - New tool Y
   
   ### Fixed
   - Bug fix Z
   ```

3. Create git tag:
   ```bash
   git tag -a v1.1.0 -m "Release version 1.1.0"
   git push origin v1.1.0
   ```

### Publishing (npm)

```bash
# Build
npm run build

# Test
npm run test:run

# Publish
npm publish
```

---

## Debugging

### VS Code Launch Configuration

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug MCP Server",
      "runtimeArgs": ["--loader", "ts-node/esm"],
      "args": ["src/index.ts"],
      "env": {
        "LOG_LEVEL": "debug"
      }
    }
  ]
}
```

### Debug Logging

Set `LOG_LEVEL=debug` in `.env` for verbose output.

---

## Contributing Checklist

Before submitting a PR:

- [ ] Code follows style guidelines
- [ ] JSDoc comments added
- [ ] Tests written and passing
- [ ] No linting errors
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Commit messages follow conventions

---

## Resources

- [MCP Protocol Docs](https://modelcontextprotocol.io)
- [D-Tools SI API Docs](https://api.d-tools.com)
- [Zod Documentation](https://zod.dev)
- [Vitest Documentation](https://vitest.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
