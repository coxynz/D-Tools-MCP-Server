---
layout: default
title: Installation
nav_order: 3
description: "Installation guide for PAVS D-Tools MCP server"
permalink: /installation
---

# Installation
{: .no_toc }

Complete guide to installing and running the PAVS D-Tools MCP server.
{: .fs-6 .fw-300 }

## Table of Contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Prerequisites

Before installing, ensure you have:

| Requirement | Version | Purpose |
|:------------|:--------|:--------|
| [Node.js](https://nodejs.org/) | ≥ 18 | Runtime environment |
| [npm](https://www.npmjs.com/) | ≥ 9 | Package manager |
| [Git](https://git-scm.com/) | Latest | Source control |
| Network access | - | Access to `api.d-tools.com` |

### Verify Prerequisites

```bash
# Check Node.js version
node --version
# Expected: v18.0.0 or higher

# Check npm version
npm --version
# Expected: 9.0.0 or higher

# Check Git
git --version
```

---

## Option 1: Install from Source

### 1. Clone the Repository

```bash
git clone https://github.com/Saml1211/pavs-dtools-mcp.git
cd pavs-dtools-mcp
```

### 2. Install Dependencies

```bash
npm install
```

This installs all required dependencies including:
- `@modelcontextprotocol/sdk` - MCP protocol implementation
- `axios` - HTTP client for API calls
- `zod` - Schema validation
- `pino` - Logging library

### 3. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your D-Tools API credentials:

```bash
# Use your preferred editor
nano .env
# or
vim .env
# or open in your code editor
```

Required environment variables:

```env
# API base URL for D-Tools System Integrator
DTOOLS_API_URL=https://api.d-tools.com

# API key issued by D-Tools System Integrator
DTOOLS_API_KEY=your-dtools-api-key

# Log level (trace|debug|info|warn|error|fatal)
LOG_LEVEL=info
```

### 4. Build the Project

```bash
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` directory.

### 5. Start the Server

```bash
npm start
```

You should see output similar to:

```
{"level":30,"time":1705312000000,"pid":12345,"hostname":"your-machine","msg":"D-Tools MCP server started"}
```

---

## Option 2: Docker Installation

### Build the Docker Image

```bash
docker build -t pavs-dtools-mcp .
```

### Run with Docker

```bash
docker run -it --rm \
  -e DTOOLS_API_URL=https://api.d-tools.com \
  -e DTOOLS_API_KEY=your-dtools-api-key \
  -e LOG_LEVEL=info \
  pavs-dtools-mcp
```

### Docker Compose

Create a `docker-compose.yml`:

```yaml
version: '3.8'

services:
  mcp-server:
    build: .
    environment:
      - DTOOLS_API_URL=https://api.d-tools.com
      - DTOOLS_API_KEY=${DTOOLS_API_KEY}
      - LOG_LEVEL=info
      # Optional webhook settings
      # - WEBHOOK_PORT=3000
      # - WEBHOOK_SECRET=your-webhook-secret
    stdin_open: true
    tty: true
```

Run with:

```bash
# Set your API key in environment
export DTOOLS_API_KEY=your-dtools-api-key

# Start the service
docker-compose up
```

---

## Option 3: Global npm Installation (Future)

{: .warning }
> This option will be available once the package is published to npm.

```bash
npm install -g pavs-dtools-mcp

# Run from anywhere
pavs-dtools-mcp
```

---

## Configure MCP Client

### Claude Desktop

1. Locate your Claude Desktop configuration:

   **Windows:**
   ```
   %APPDATA%/Claude/config.json
   ```

   **macOS:**
   ```
   ~/Library/Application Support/Claude/config.json
   ```

2. Add the D-Tools MCP server:

   ```json
   {
     "mcpServers": {
       "d-tools": {
         "command": "node",
         "args": ["/path/to/pavs-dtools-mcp/dist/index.js"],
         "env": {
           "DTOOLS_API_URL": "https://api.d-tools.com",
           "DTOOLS_API_KEY": "your-dtools-api-key",
           "LOG_LEVEL": "info"
         }
       }
     }
   }
   ```

3. Restart Claude Desktop

4. Test with natural language:
   - "List all projects"
   - "Get project details for proj-001"
   - "Analyze profitability of project proj-001"

### Other MCP Clients

The server uses stdio transport, compatible with any MCP client. Configure with:

- **Command:** `node`
- **Arguments:** `/path/to/pavs-dtools-mcp/dist/index.js`
- **Environment:** Set `DTOOLS_API_URL` and `DTOOLS_API_KEY`

---

## Verify Installation

### Test the Build

```bash
# Run linting
npm run lint

# Run tests
npm run test:run

# Expected: All tests passing
```

### Test with MCP Inspector

```bash
# Install MCP Inspector globally
npm install -g @modelcontextprotocol/inspector

# Run with your server
npx @modelcontextprotocol/inspector node dist/index.js
```

This opens a web interface at `http://localhost:5173` where you can:
- Browse all 25 available tools
- Test tool invocations
- View request/response logs

---

## Troubleshooting

### "Cannot find module" errors

```bash
# Reinstall dependencies
rm -rf node_modules
npm install
npm run build
```

### "DTOOLS_API_KEY is required" error

Ensure your `.env` file exists and contains a valid API key:

```bash
cat .env | grep DTOOLS_API_KEY
# Should show: DTOOLS_API_KEY=your-key
```

### Build errors

```bash
# Clean and rebuild
rm -rf dist
npm run build

# Check TypeScript version
npx tsc --version
```

### Connection refused errors

- Verify network access to `api.d-tools.com`
- Check firewall settings
- Confirm `DTOOLS_API_URL` is correct

---

## Next Steps

- [Configure Environment Variables](configuration)
- [Explore Available Tools](tools)
- [Learn Testing Approaches](testing)
- [Development Guide](development)
