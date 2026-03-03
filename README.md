# PAVS D-Tools MCP Server

[![CI](https://github.com/Saml1211/pavs-dtools-mcp/workflows/CI/badge.svg)](https://github.com/Saml1211/pavs-dtools-mcp/actions)
![Tests](https://img.shields.io/badge/Tests-96%2B%20passing-brightgreen)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Documentation-blue)](https://saml1211.github.io/pavs-dtools-mcp/)
![Node.js](https://img.shields.io/badge/node.js-%3E%3D%2018-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![MCP](https://img.shields.io/badge/MCP-Protocol-orange)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)

This repository contains a production‑ready [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server that exposes critical workflows from the D‑Tools System Integrator (SI) API to AI agents and MCP clients.  It is designed for professional audio‑visual (AV) integrators who use D‑Tools SI to manage projects, tasks, catalogs and orders.  The server implements **25 tools** covering CRUD operations and analytics, wraps the official SI REST API and runs over **stdin/stdout**, making it compatible with Claude Desktop and other MCP hosts.

**📚 [View Full Documentation](https://saml1211.github.io/pavs-dtools-mcp/)**

Internally it uses TypeScript, strict input validation, Pino logging and retry/backoff policies for resilience.

## Why D‑Tools SI and MCP?

The D‑Tools SI API allows third‑party integrations to **publish catalogs and projects** to SI users and to **subscribe to projects and catalogs** published by SI users.

All API calls require a custom header `X‑DTSI‑ApiKey` with a valid API key.  This API follows a queue‑based publish/subscribe model: integrators publish changes to a queue, and subscribers poll or receive webhooks to consume those changes.

Such an architecture decouples producers and consumers, allowing asynchronous many‑to‑many communication:

- Producers publish changes without knowing who consumes them
- Consumers receive updates without polling the source directly
- Multiple subscribers can receive the same events independently

MCP standardises how AI agents access external tools and data.  By implementing the SI workflows as MCP tools and resources, we make it easy for AI assistants to design, estimate and manage AV projects without bespoke code.  The server uses the official TypeScript SDK; starting it requires only a node process and a configured API key.

## Quick Start

```bash
# 1. Clone and install
git clone https://github.com/Saml1211/pavs-dtools-mcp.git
cd pavs-dtools-mcp
npm install

# 2. Configure
cp .env.example .env
# Edit .env with your D-Tools API key

# 3. Build and run
npm run build
npm start
```

**That's it!** The MCP server is now running and ready for Claude Desktop or any MCP client.

### Configure Claude Desktop

Add to your Claude Desktop config (`%APPDATA%/Claude/config.json` on Windows, `~/Library/Application Support/Claude/config.json` on macOS):

```json
{
  "mcpServers": {
    "d-tools": {
      "command": "node",
      "args": ["/path/to/pavs-dtools-mcp/dist/index.js"],
      "env": {
        "DTOOLS_API_URL": "https://api.d-tools.com",
        "DTOOLS_API_KEY": "your-dtools-api-key"
      }
    }
  }
}
```

Restart Claude Desktop and test with:
- "List all projects"
- "Analyze profitability of project proj-001"
- "Create a new client"

## Features

- **Comprehensive toolset** – 25 tools covering projects, clients, catalogs, tasks, service orders, purchase orders, plus health monitoring, analytics for profitability and equipment summaries.
- **Real SI integration** – calls the official SI API with the required `X‑DTSI‑ApiKey` header and respects the publish/subscribe semantics.
- **Strict validation** – input arguments are validated with Zod, preventing invalid data from reaching SI.
- **Resilient HTTP client** – uses axios with exponential retry to handle transient network errors.
- **Event‑driven design** – optional webhook listener verifies signatures and dispatches events.
- **Modern TypeScript** – ES2022 modules, strict compiler options, ESLint and Prettier.

## Documentation

- **[Home](https://saml1211.github.io/pavs-dtools-mcp/)** - Overview and quick start
- **[Tool Reference](https://saml1211.github.io/pavs-dtools-mcp/tools)** - All 25 tools documented with examples
- **[Installation Guide](https://saml1211.github.io/pavs-dtools-mcp/installation)** - Detailed setup instructions
- **[Configuration](https://saml1211.github.io/pavs-dtools-mcp/configuration)** - Environment variables and settings
- **[Testing Guide](https://saml1211.github.io/pavs-dtools-mcp/testing)** - Testing with or without real D-Tools access
- **[API Reference](https://saml1211.github.io/pavs-dtools-mcp/api-reference)** - D-Tools SI API documentation
- **[Development](https://saml1211.github.io/pavs-dtools-mcp/development)** - Contributing and extending

## Installation

1. **Prerequisites:** Install [Node.js ≥ 18](https://nodejs.org/) and [npm](https://www.npmjs.com/).  Ensure network access to `api.d-tools.com`.
2. **Clone the repository:**

   ```bash
   git clone https://github.com/Saml1211/pavs-dtools-mcp.git && cd pavs-dtools-mcp
   ```

3. **Install dependencies:**

   ```bash
   npm install
   ```

4. **Configure environment:** Copy `.env.example` to `.env` and fill in your D‑Tools API key and optional webhook settings.

   ```bash
   cp .env.example .env
   # edit .env to set DTOOLS_API_KEY and optional WEBHOOK_* values
   ```

### Docker Installation

```bash
# Build image
docker build -t pavs-dtools-mcp .

# Run container
docker run -it --rm \
  -e DTOOLS_API_URL=https://api.d-tools.com \
  -e DTOOLS_API_KEY=your-dtools-api-key \
  pavs-dtools-mcp
```

## Building and running

Compile the TypeScript sources and start the MCP server:

```bash
# Lint and compile to the `dist` folder
npm run build

# Start the server over stdio
npm start
```

When running via `npm start`, the server initializes an MCP server instance, registers all tools and connects to stdin/stdout using `StdioServerTransport`.  The server will block and wait for messages from an MCP host.  Logs are emitted to stderr and use the level defined in `LOG_LEVEL`.

## Tools and workflows

Below is a high‑level overview of each tool and its purpose.  Arguments are validated, so only the required properties need to be supplied.

| Category           | Tool name                        | Purpose |
|:-------------------|:---------------------------------|:--------|
| **Projects**       | `get_project`                    | Fetch a project or change order by ID. |
|                    | `list_projects`                  | List projects with optional filters and pagination. |
|                    | `create_project`                 | Publish a new project to SI. |
|                    | `update_project`                 | Update an existing project. |
|                    | `archive_project`                | Archive or unarchive one or more projects. |
|                    | `analyze_project_profitability`  | Compute total cost, revenue, profit and margin for a project. |
|                    | `get_equipment_summary`          | Summarise equipment by category/product with quantities and costs. |
| **Clients**        | `get_client`                     | Retrieve a client by ID. |
|                    | `list_clients`                   | List clients with pagination and search. |
|                    | `create_client`                  | Publish a new client. |
|                    | `update_client`                  | Update an existing client. |
| **Catalogs**       | `get_catalog`                    | Fetch a product catalog entry by ID. |
|                    | `search_products`                | Search catalog products by keyword. |
|                    | `list_catalogs`                  | List catalogs with pagination. |
| **Tasks**          | `get_task`                       | Retrieve a task by ID. |
|                    | `list_tasks`                     | List tasks with optional filters. |
|                    | `create_task`                    | Publish a new task. |
|                    | `update_task`                    | Update an existing task. |
| **Service orders** | `get_service_order`              | Retrieve a service order by ID. |
|                    | `list_service_orders`            | List service orders. |
|                    | `create_service_order`           | Publish a new service order. |
| **Purchase orders**| `get_purchase_order`             | Retrieve a purchase order by ID. |
|                    | `list_purchase_orders`           | List purchase orders with filters. |
| **Health**         | `health_check`                   | Comprehensive server health status. |
|                    | `server_status`                  | Quick server status overview. |

### Example calls

To call tools from an MCP client you send a `call_tool` request.  Below are sample JSON snippets illustrating typical usage.  Note that the MCP host will wrap these in its own protocol envelopes.

#### Fetch a project

```json
{
  "name": "get_project",
  "arguments": { "id": "12345" }
}
```

#### Analyse project profitability

```json
{
  "name": "analyze_project_profitability",
  "arguments": { "id": "12345" }
}
```

#### Create a new client

```json
{
  "name": "create_client",
  "arguments": {
    "client": {
      "name": "Acme Corp",
      "email": "info@acme.example",
      "phone": "+1 555‑0100"
    }
  }
}
```

In each case the response will contain a `content` array.  For example, a successful `get_project` call will return the project details as JSON text.

## Testing

Test without real D-Tools access using the included Mock API:

```bash
# Terminal 1: Start mock API
node mock-api/server.js

# Terminal 2: Run tests with mock
cp .env.test .env
npm run build
npm run test:run
```

See [TESTING.md](TESTING.md) and the [Testing Guide](https://saml1211.github.io/pavs-dtools-mcp/testing) for complete details.

## Development notes

### Code structure

- **`src/index.ts`** – entry point; creates an MCP server, registers tools and connects via stdio.  See the [Medium article](https://medium.com/@dogukanakkaya/writing-an-mcp-server-with-typescript-b1caf1b2caf1) for an example of how to use `McpServer` and `StdioServerTransport`.
- **`src/config.ts`** – loads and validates environment variables using Zod.
- **`src/logger.ts`** – sets up a Pino logger with redaction of sensitive headers.
- **`src/lib/dtools-client.ts`** – Axios client for the SI API.  Implements retry/backoff and wraps each endpoint exposed by our tools.
- **`src/tools/`** – Each module registers related tools with the MCP server.  For example, `projects.ts` implements analytics calculations for profitability and equipment summaries.
- **`src/lib/webhook-server.ts`** – Optional HTTP server that verifies HMAC signatures and dispatches SI webhook events.

### Publish/subscribe considerations

The SI API uses a queue‑based, publish/subscribe model.  Our client publishes changes (e.g. new projects) using `Publish/…` endpoints and consumes changes using `Subscribe/…` endpoints.

The publish–subscribe pattern provides several key benefits:

- **Decoupling** – producers and consumers operate independently without direct connections
- **Scalability** – supports asynchronous, many‑to‑many communication patterns
- **Flexibility** – new subscribers can be added without modifying publishers

When listing data you may need to perform pagination to drain the queue completely.  This server exposes `pageNumber` and `pageSize` arguments on list tools and applies retry logic for transient failures.

### Security

- **API key:** Your SI API key must remain secret.  It is loaded from `.env` and attached as the `X‑DTSI‑ApiKey` header on every request.  The logger redacts this header to prevent leakage.
- **Webhook verification:** If you enable webhooks, the server verifies the `x‑signature` header using HMAC SHA‑256 before dispatching events.
- **Validation:** Inputs are validated with Zod, ensuring that malformed requests never reach the SI API.

### Troubleshooting

- **No tools listed in host:** Ensure the server process is running and has completed startup.  Check that it prints `D‑Tools MCP server started`.  Verify that the API key is correct and the host can connect.
- **Authentication errors:** A 401 error typically indicates an invalid or missing API key.  Double‑check `DTOOLS_API_KEY` in your `.env` file.
- **Empty responses:** When listing entities you must publish or subscribe to the relevant data first; SI only returns what has been published to the queue.  Use `searchText` and other filters to narrow results if necessary.
- **Timeouts or network errors:** The client automatically retries transient failures up to three times with exponential backoff, but prolonged outages will still surface as errors.  Check your network connection and SI server status.

## Contributing

Contributions and improvements are welcome!  Please submit pull requests with clear descriptions.  If you discover issues with the SI API, consider contacting D‑Tools support.

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed contribution guidelines.

## License

This project is licensed under the [MIT License](LICENSE).

---

**Built with ❤️ for the Pro AV integration community**
