---
layout: default
title: Home
nav_order: 1
description: 'D-Tools MCP Server - A production-ready Model Context Protocol server for D-Tools System Integrator'
permalink: /
---

# D-Tools MCP Server

{: .fs-9 }

A production-ready [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server that exposes critical workflows from the D-Tools System Integrator (SI) API to AI agents and MCP clients.
{: .fs-6 .fw-300 }

[Get Started](#quick-start){: .btn .btn-primary .fs-5 .mb-4 .mb-md-0 .mr-2 }
[View on GitHub](https://github.com/Saml1211/D-Tools-MCP-Server){: .btn .fs-5 .mb-4 .mb-md-0 }

---

## Overview

The D-Tools MCP Server is designed for professional audio-visual (AV) integrators who use D-Tools SI to manage projects, tasks, catalogs, and orders. The server implements **25 tools** covering CRUD operations and analytics, wraps the official SI REST API, and runs over **stdin/stdout**, making it compatible with Claude Desktop and other MCP hosts.

### Why D-Tools SI and MCP?

The D-Tools SI API allows third-party integrations to **publish catalogs and projects** to SI users and to **subscribe to projects and catalogs** published by SI users.

All API calls require a custom header `X-DTSI-ApiKey` with a valid API key. This API follows a queue-based publish/subscribe model: integrators publish changes to a queue, and subscribers poll or receive webhooks to consume those changes.

Such an architecture decouples producers and consumers, allowing asynchronous many-to-many communication:

- **Producers** publish changes without knowing who consumes them
- **Consumers** receive updates without polling the source directly
- **Multiple subscribers** can receive the same events independently

MCP standardises how AI agents access external tools and data. By implementing the SI workflows as MCP tools and resources, we make it easy for AI assistants to design, estimate and manage AV projects without bespoke code.

---

## Features

| Feature                    | Description                                                                                          |
| :------------------------- | :--------------------------------------------------------------------------------------------------- |
| **25 Comprehensive Tools** | Covering projects, clients, catalogs, tasks, service orders, purchase orders, plus health monitoring |
| **Real SI Integration**    | Calls the official SI API with the required `X-DTSI-ApiKey` header                                   |
| **Strict Validation**      | Input arguments are validated with Zod, preventing invalid data from reaching SI                     |
| **Resilient HTTP Client**  | Uses axios with exponential retry to handle transient network errors                                 |
| **Event-Driven Design**    | Optional webhook listener verifies signatures and dispatches events                                  |
| **Modern TypeScript**      | ES2022 modules, strict compiler options, ESLint and Prettier                                         |

---

## Quick Start

### Prerequisites

- [Node.js ≥ 18](https://nodejs.org/)
- [npm](https://www.npmjs.com/)
- Network access to `api.d-tools.com`

### Installation

```bash
# Clone the repository
git clone https://github.com/Saml1211/D-Tools-MCP-Server.git
cd dtools-mcp

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your D-Tools API key
```

### Build and Run

```bash
# Compile TypeScript
npm run build

# Start the server
npm start
```

You should see: `D-Tools MCP server started`

---

## Tool Categories

| Category            | Tools   | Description                                                       |
| :------------------ | :------ | :---------------------------------------------------------------- |
| **Projects**        | 7 tools | Full CRUD, archiving, profitability analysis, equipment summaries |
| **Clients**         | 4 tools | Client management with pagination and search                      |
| **Catalogs**        | 3 tools | Product catalog search and retrieval                              |
| **Tasks**           | 4 tools | Task management linked to projects                                |
| **Service Orders**  | 3 tools | Service order tracking and creation                               |
| **Purchase Orders** | 2 tools | Purchase order retrieval and listing                              |
| **Health**          | 2 tools | Server diagnostics and monitoring                                 |

[View All Tools →](tools){: .btn .btn-outline }

---

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   MCP Client    │────▶│   MCP Server     │────▶│  D-Tools SI API │
│ (Claude Desktop)│     │  (this project)  │     │  (api.d-tools)  │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                               │
                               ▼
                        ┌──────────────────┐
                        │  Webhook Server  │
                        │   (optional)     │
                        └──────────────────┘
```

The server uses a modular architecture:

- **`src/index.ts`** – Entry point; creates MCP server and registers tools
- **`src/config.ts`** – Environment variable validation with Zod
- **`src/lib/dtools-client.ts`** – Axios client with retry/backoff policies
- **`src/tools/`** – Tool implementations organized by domain
- **`src/lib/webhook-server.ts`** – Optional HTTP server for webhook events

---

## Example Usage

### Fetch a Project

```json
{
  "name": "get_project",
  "arguments": { "id": "12345" }
}
```

### Analyze Project Profitability

```json
{
  "name": "analyze_project_profitability",
  "arguments": { "id": "12345" }
}
```

### Create a Client

```json
{
  "name": "create_client",
  "arguments": {
    "client": {
      "name": "Acme Corp",
      "email": "info@acme.example",
      "phone": "+1 555-0100"
    }
  }
}
```

---

## Documentation

- [Installation Guide](installation)
- [Configuration Reference](configuration)
- [Tool Reference](tools)
- [API Documentation](api-reference)
- [Publish Endpoints Notes](publish-endpoints)
- [Testing Guide](testing)
- [Development Guide](development)

---

## Badges

![Node.js](https://img.shields.io/badge/node.js-%3E%3D%2018-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![MCP](https://img.shields.io/badge/MCP-Protocol-orange)
![License](https://img.shields.io/badge/License-MIT-green)
![Tests](https://img.shields.io/badge/Tests-96%2B%20passing-brightgreen)

---

## Support

- [GitHub Issues](https://github.com/Saml1211/D-Tools-MCP-Server/issues)
- [Testing Guide](testing)
- [Contributing Guidelines](https://github.com/Saml1211/D-Tools-MCP-Server/blob/main/CONTRIBUTING.md)

## License

This project is licensed under the [MIT License](https://github.com/Saml1211/D-Tools-MCP-Server/blob/main/LICENSE).
