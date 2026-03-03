# Testing Guide for D-Tools MCP Server

This guide explains how to test the MCP server **without** having access to real D-Tools System Integrator.

## Overview

The project includes a **Mock D-Tools API Server** that simulates the real D-Tools SI API. This allows you to:

- Test all 25 MCP tools
- Verify request/response handling
- Validate error scenarios
- Demonstrate functionality to stakeholders
- Develop new features safely

## Quick Start

### 1. Start the Mock API Server

```bash
# In terminal 1: Start the mock server
node mock-api/server.js
```

The mock server will start on `http://localhost:3456` and display:
- Available endpoints
- API key to use
- Sample data loaded

### 2. Configure Environment

```bash
# Copy test environment config
cp .env.test .env
```

The `.env.test` file is pre-configured to connect to the mock server:
```
DTOOLS_API_URL=http://localhost:3456
DTOOLS_API_KEY=test-api-key
```

### 3. Run the MCP Server

```bash
# In terminal 2: Build and start the MCP server
npm run build
npm start
```

You should see: `D-Tools MCP server started`

### 4. Test with MCP Inspector

Install and use the official MCP Inspector:

```bash
# Install globally
npm install -g @modelcontextprotocol/inspector

# Run inspector with your server
npx @modelcontextprotocol/inspector node dist/index.js
```

This opens a web interface where you can:
- Browse all 25 available tools
- Test tool invocations
- View request/response logs
- Verify tool schemas

## Testing Approaches

### Approach 1: Unit Tests (Fastest)

```bash
# Run all unit tests (no external dependencies)
npm run test:run

# Run with coverage
npm run test:coverage
```

These tests use mocked dependencies and run in ~3 seconds.

### Approach 2: Integration Tests (With Mock API)

```bash
# The integration tests automatically start the mock server
npm run test:run -- src/__tests__/integration.test.ts
```

Integration tests verify:
- Full HTTP request/response cycle
- API authentication
- All CRUD operations
- Error handling
- Pagination
- Search functionality

### Approach 3: Manual Testing with MCP Inspector

Best for interactive exploration and demonstrations:

```bash
# Terminal 1: Start mock API
node mock-api/server.js

# Terminal 2: Start MCP server with test config
npm run build
npm start

# Terminal 3: Launch inspector
npx @modelcontextprotocol/inspector node dist/index.js
```

### Approach 4: End-to-End with Real MCP Client

Test with Claude Desktop or other MCP clients:

1. Create `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "d-tools": {
      "command": "node",
      "args": ["C:/Users/SamLyndon/Projects/Work/pavs-dtools-mcp/dist/index.js"],
      "env": {
        "DTOOLS_API_URL": "http://localhost:3456",
        "DTOOLS_API_KEY": "test-api-key"
      }
    }
  }
}
```

2. Place in Claude Desktop config directory:
   - Windows: `%APPDATA%/Claude/config.json`
   - macOS: `~/Library/Application Support/Claude/config.json`

3. Restart Claude Desktop

4. Test queries:
   - "List all projects"
   - "Get project proj-001"
   - "Analyze profitability of project proj-001"
   - "List clients"
   - "Search for display products"

## What's in the Mock API?

The mock server includes realistic sample data:

### Projects (2)
- `proj-001`: Conference Room AV Upgrade (In Progress)
- `proj-002`: Boardroom Installation (Draft)

### Clients (2)
- `client-001`: Acme Corporation
- `client-002`: TechStart Inc

### Catalog Items (2)
- `cat-001`: Professional 4K Display 65"
- `cat-002`: All-in-One Video Bar

### Tasks, Service Orders, Purchase Orders
Pre-populated with linked data for realistic testing.

## Verifying Real-World Behavior

### 1. Authentication
```bash
# This should fail (no API key)
curl http://localhost:3456/SI/Subscribe/Projects

# This should succeed
curl -H "X-DTSI-ApiKey: test-api-key" http://localhost:3456/SI/Subscribe/Projects
```

### 2. Pagination
```bash
# Get first page
curl -H "X-DTSI-ApiKey: test-api-key" "http://localhost:3456/SI/Subscribe/Projects?pageNumber=1&pageSize=1"
```

### 3. Search
```bash
# Search projects
curl -H "X-DTSI-ApiKey: test-api-key" "http://localhost:3456/SI/Subscribe/Projects?searchText=conference"
```

### 4. Error Handling
```bash
# 404 Not Found
curl -H "X-DTSI-ApiKey: test-api-key" "http://localhost:3456/SI/Subscribe/Projects?id=nonexistent"

# 401 Unauthorized
curl http://localhost:3456/SI/Subscribe/Projects
```

### 5. Project Profitability Analysis
```bash
# Get project with items
curl -H "X-DTSI-ApiKey: test-api-key" "http://localhost:3456/SI/Subscribe/Projects?id=proj-001"
```

Response includes:
```json
{
  "id": "proj-001",
  "name": "Conference Room AV Upgrade",
  "items": [
    {
      "quantity": 2,
      "cost": 2500,
      "price": 3500,
      "category": "Displays"
    }
  ]
}
```

## Load Testing

Test rate limiting with the mock server:

```bash
# Send 110 requests rapidly (should trigger rate limiting)
for i in {1..110}; do
  curl -s -H "X-DTSI-ApiKey: test-api-key" http://localhost:3456/SI/Subscribe/Projects > /dev/null &
done
wait
```

## Webhook Testing

The mock server logs webhook events. Test webhook handlers:

```bash
# Send test webhook
curl -X POST \
  -H "Content-Type: application/json" \
  -H "X-Signature: <calculated-signature>" \
  -d '{"event":"project.created","projectId":"proj-001","data":{}}' \
  http://localhost:3000/webhook
```

## Continuous Integration

The CI workflow (`./github/workflows/ci.yml`) automatically:
1. Starts the mock API server
2. Runs all unit tests
3. Runs integration tests against mock
4. Verifies build output

See the workflow for how to replicate in your own CI/CD.

## Docker Testing (Optional)

Create a `docker-compose.test.yml` for isolated testing:

```yaml
version: '3.8'
services:
  mock-api:
    build: ./mock-api
    ports:
      - "3456:3456"
    environment:
      - MOCK_API_PORT=3456
  
  mcp-server:
    build: .
    environment:
      - DTOOLS_API_URL=http://mock-api:3456
      - DTOOLS_API_KEY=test-api-key
    depends_on:
      - mock-api
```

## Troubleshooting

### Mock server won't start
```bash
# Check port availability
netstat -an | findstr 3456

# Kill existing process or change port
set MOCK_API_PORT=3457
node mock-api/server.js
```

### MCP server can't connect
```bash
# Verify mock server is running
curl http://localhost:3456/health

# Check .env configuration
cat .env
```

### Tests failing
```bash
# Run with verbose output
npm run test:run -- --reporter=verbose

# Run specific test file
npm run test:run -- src/__tests__/integration.test.ts
```

## Proving It Works

To demonstrate the MCP server works without real D-Tools:

1. **Show Test Results**: Run `npm run test:coverage` - 96+ tests passing
2. **Interactive Demo**: Use MCP Inspector to show all tools working
3. **API Logs**: Show mock server logs handling real HTTP requests
4. **Documentation**: Point to this TESTING.md and integration test suite

## Next Steps

Once satisfied with mock testing:

1. Request D-Tools SI API access
2. Update `.env` with real credentials:
   ```
   DTOOLS_API_URL=https://api.d-tools.com
   DTOOLS_API_KEY=your-real-api-key
   ```
3. Run same tests - they should pass with real API
4. Deploy to production

## Support

For testing issues:
- Check mock server logs
- Verify environment configuration
- Review integration test output
- Check GitHub Issues
