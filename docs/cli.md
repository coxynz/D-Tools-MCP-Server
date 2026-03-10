# CLI Testing Tool

The CLI Testing Tool allows you to test MCP tools from the command line without needing an MCP client like Claude Desktop or Cursor.

## Overview

This tool provides:
- **List Command**: View all available MCP tools organized by category
- **Run Command**: Execute any MCP tool with JSON arguments
- **Mock Mode**: Test against a local mock API server instead of the real D-Tools API
- **Interactive Mode**: Guided tool selection and execution

## Prerequisites

Before using the CLI tool, ensure you have:
1. Built the project: `npm run build`
2. For real API usage: Configure environment variables (see [Configuration](#configuration))
3. For mock API usage: Start the mock server (see [Mock Mode](#mock-mode))

## Installation

The CLI tool is included in the project. After installing dependencies and building:

```bash
npm install
npm run build
```

## Configuration

### Environment Variables

For real D-Tools API usage, set these environment variables:

```bash
# Required for real API
DTOOLS_API_URL=https://api.d-tools.com
DTOOLS_API_KEY=your-api-key-here

# Optional
LOG_LEVEL=info
```

You can create a `.env` file in the project root:

```bash
cp .env.example .env
# Edit .env with your actual API credentials
```

### Mock API

The mock API runs locally and simulates the D-Tools API for testing:

```bash
# Start the mock API server (runs on port 3456)
npm run test:mock-api
```

The mock server provides:
- Sample projects, clients, catalogs, tasks, and orders
- Realistic API responses
- A fixed test API key: `test-api-key`
- A `/health` endpoint for readiness checks

## Usage

### List All Tools

Display all available MCP tools organized by category:

```bash
# Using npm script
npm run tool:list

# Or directly
node dist/cli/test-tool.js list
```

Output example:
```
════════════════════════════════════════════════════════════
  Available MCP Tools
════════════════════════════════════════════════════════════

Projects
────────────────────────────────────────

  get_project
  Retrieve a single project or change order by ID

  list_projects
  List projects with optional filters and pagination

  create_project
  Create a new project with optional items
  ...

Total: 25 tools across 7 categories
```

### Run a Tool

Execute a specific tool with JSON arguments:

```bash
# Syntax
npm run tool:run -- <tool-name> '[json-arguments]'

# Examples
npm run tool:run -- get_project '{"id": "proj-001"}'
npm run tool:run -- list_projects '{"pageSize": 10}'
npm run tool:run -- health_check
```

### Mock Mode

Run tools against the local mock API instead of the real D-Tools API:

```bash
# Start mock server in one terminal
npm run test:mock-api

# In another terminal, run tools with --mock flag
npm run tool:run -- --mock get_project '{"id": "proj-001"}'
npm run tool:run -- --mock list_projects
npm run tool:run -- --mock health_check
```

The `tool:mock` script provides a convenient shorthand:

```bash
# These are equivalent:
npm run tool:mock run get_project '{"id": "proj-001"}'
npm run tool:run -- --mock get_project '{"id": "proj-001"}'
```

### Interactive Mode

Launch an interactive prompt to select and run tools:

```bash
# With real API
npm run tool:interactive

# With mock API
npm run tool:interactive -- --mock
```

Interactive mode guides you through:
1. Selecting a tool category
2. Choosing a specific tool
3. Entering JSON arguments (with schema hints)

## Available Tools

### Projects (7 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `get_project` | Retrieve a project by ID | `{"id": "proj-001"}` |
| `list_projects` | List projects with pagination | `{"pageSize": 10, "includeArchived": true}` |
| `create_project` | Create a new project | `{"project": {"name": "New Project", "clientId": "client-001"}}` |
| `update_project` | Update existing project | `{"project": {"id": "proj-001", "status": "Completed"}}` |
| `archive_project` | Archive/unarchive projects | `{"ids": ["proj-001"], "archive": true}` |
| `analyze_project_profitability` | Analyze project margins | `{"id": "proj-001"}` |
| `get_equipment_summary` | Get equipment by category | `{"id": "proj-001"}` |

### Clients (4 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `get_client` | Get client by ID | `{"id": "client-001"}` |
| `list_clients` | List all clients | `{"pageSize": 50}` |
| `create_client` | Create a new client | `{"client": {"name": "John Doe", "email": "john@example.com"}}` |
| `update_client` | Update client info | `{"client": {"id": "client-001", "phone": "+1234567890"}}` |

### Catalogs (3 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `get_catalog` | Get catalog item by ID | `{"id": "cat-001"}` |
| `list_catalogs` | List all catalogs | `{"pageSize": 20}` |
| `search_products` | Search products | `{"searchText": "4K Display"}` |

### Tasks (4 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `get_task` | Get task by ID | `{"id": "task-001"}` |
| `list_tasks` | List tasks with filters | `{"projectId": "proj-001"}` |
| `create_task` | Create a new task | `{"task": {"name": "Install cables", "projectId": "proj-001"}}` |
| `update_task` | Update task details | `{"task": {"id": "task-001", "status": "Completed"}}` |

### Service Orders (3 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `get_service_order` | Get service order by ID | `{"id": "so-001"}` |
| `list_service_orders` | List service orders | `{"pageSize": 10}` |
| `create_service_order` | Create service order | `{"serviceOrder": {"name": "Installation", "projectId": "proj-001"}}` |

### Purchase Orders (2 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `get_purchase_order` | Get PO by ID | `{"id": "po-001"}` |
| `list_purchase_orders` | List purchase orders | `{"pageSize": 10}` |

### Health (2 tools)

| Tool | Description | Example Arguments |
|------|-------------|-------------------|
| `health_check` | Full health status | `{}` |
| `server_status` | Quick status check | `{}` |

## Examples

### Real API Examples

```bash
# Check API health
npm run tool:run -- health_check

# List first 5 projects
npm run tool:run -- list_projects '{"pageSize": 5}'

# Get specific project
npm run tool:run -- get_project '{"id": "your-project-id"}'

# Search clients
npm run tool:run -- list_clients '{"searchText": "Acme"}'

# Create a new client
npm run tool:run -- create_client '{
  "client": {
    "name": "New Client",
    "email": "client@example.com",
    "company": "Client Corp"
  }
}'

# Analyze project profitability
npm run tool:run -- analyze_project_profitability '{"id": "your-project-id"}'
```

### Mock API Examples

```bash
# Start mock server
npm run test:mock-api &

# Test with mock data
npm run tool:run -- --mock health_check
npm run tool:run -- --mock get_project '{"id": "proj-001"}'
npm run tool:run -- --mock list_projects
npm run tool:run -- --mock get_client '{"id": "client-001"}'
npm run tool:run -- --mock search_products '{"searchText": "Display"}'
npm run tool:run -- --mock analyze_project_profitability '{"id": "proj-001"}'
```

## Output Formatting

The CLI tool formats output with colors for better readability:
- **Green (✓)**: Success messages
- **Red (✗)**: Error messages
- **Blue (ℹ)**: Information messages
- **Cyan**: Headers and separators
- **Yellow**: Category names

JSON responses are pretty-printed with 2-space indentation.

## Troubleshooting

### "DTOOLS_API_URL and DTOOLS_API_KEY environment variables must be set"

You need to either:
1. Set the environment variables for real API access
2. Use the `--mock` flag to use the mock API

### "Cannot find module"

Make sure you've built the project:
```bash
npm run build
```

### Connection refused when using --mock

Ensure the mock API server is running:
```bash
npm run test:mock-api
```

### Invalid JSON arguments

Ensure your JSON is properly formatted and quoted:
```bash
# Wrong
npm run tool:run -- get_project '{id: "proj-001"}'

# Correct
npm run tool:run -- get_project '{"id": "proj-001"}'
```

## Script Reference

| Script | Description |
|--------|-------------|
| `npm run tool:list` | List all available tools |
| `npm run tool:run -- <args>` | Run a tool with arguments |
| `npm run tool:mock run <args>` | Run a tool against mock API |
| `npm run tool:interactive` | Start interactive mode |
| `npm run test:mock-api` | Start the mock API server |

## See Also

- [API Reference](./api-reference.md) - Full API documentation
- [Testing Guide](./testing.md) - Testing strategies and examples
- [Configuration](./configuration.md) - Server configuration options
