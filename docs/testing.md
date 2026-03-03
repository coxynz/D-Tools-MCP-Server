---
layout: default
title: Testing
nav_order: 5
description: "Testing guide for PAVS D-Tools MCP server"
permalink: /testing
---

# Testing Guide
{: .no_toc }

Complete guide to testing the MCP server with or without real D-Tools System Integrator access.
{: .fs-6 .fw-300 }

## Table of Contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Overview

The project includes comprehensive testing capabilities:

| Test Type | Speed | Coverage | Purpose |
|:----------|:------|:---------|:--------|
| **Unit Tests** | ~3 seconds | Individual functions | Fast feedback during development |
| **Integration Tests** | ~10 seconds | Full HTTP cycle | Verify API interactions |
| **Mock API Tests** | ~5 seconds | All 25 tools | Test without real D-Tools |
| **E2E Tests** | Variable | Full system | Real-world scenarios |

---

## Quick Start

### Run All Tests

```bash
# Run unit tests
npm run test:run

# Run with coverage report
npm run test:coverage
```

### Test with Mock API

The mock API simulates D-Tools SI without requiring real credentials:

```bash
# Terminal 1: Start mock API
node mock-api/server.js

# Terminal 2: Copy test config
cp .env.test .env

# Terminal 3: Run tests
npm run build
npm run test:run -- src/__tests__/integration.test.ts
```

---

## Mock API Server

The mock API provides a complete simulation of D-Tools SI endpoints.

### Features

- **Realistic data** - 2+ sample projects, clients, catalogs
- **Authentication** - Validates `X-DTSI-ApiKey` header
- **Pagination** - Supports pageNumber/pageSize
- **Search** - Filters by searchText parameter
- **Error simulation** - Returns appropriate HTTP status codes
- **Webhook logging** - Captures webhook events

### Starting the Mock Server

```bash
node mock-api/server.js
```

Output:
```
Mock D-Tools API Server running on http://localhost:3456

Available endpoints:
- GET  /health              - Health check
- GET  /SI/Subscribe/Projects       - List/get projects
- POST /SI/Publish/Projects         - Create projects
- POST /SI/Publish/Projects/Update  - Update projects
- ... and more

Test API Key: test-api-key
```

### Sample Data

The mock server includes:

| Entity | Count | Examples |
|:-------|:------|:---------|
| Projects | 2 | Conference Room AV Upgrade, Boardroom Installation |
| Clients | 2 | Acme Corporation, TechStart Inc |
| Catalogs | 2 | 4K Display 65", All-in-One Video Bar |
| Tasks | 2 | Install displays, Cable management |
| Service Orders | 1 | Annual Maintenance |
| Purchase Orders | 1 | Equipment procurement |

---

## Testing Approaches

### Approach 1: Unit Tests (Fastest)

```bash
# Run all unit tests
npm run test:run

# Run specific test file
npm run test:run -- src/__tests__/auth.test.ts

# Run with watch mode (re-runs on file changes)
npm test
```

**What's tested:**
- Authentication logic
- Error handling
- Rate limiting
- Request context
- Type validation

### Approach 2: Integration Tests

```bash
# Run integration tests with mock API
npm run test:integration

# Or full e2e test
npm run test:e2e
```

**What's tested:**
- Full HTTP request/response cycle
- API authentication
- All CRUD operations
- Error handling
- Pagination behavior
- Search functionality

### Approach 3: MCP Inspector (Interactive)

Best for exploring and demonstrating:

```bash
# Terminal 1: Start mock API
node mock-api/server.js

# Terminal 2: Build and start MCP server
npm run build
npm start

# Terminal 3: Launch inspector
npx @modelcontextprotocol/inspector node dist/index.js
```

The inspector opens at `http://localhost:5173` with:
- Tool browser
- Interactive invocation
- Request/response logs
- Schema validation

### Approach 4: Manual API Testing

Test endpoints directly with curl:

```bash
# Set mock API key
API_KEY=test-api-key
BASE_URL=http://localhost:3456

# Health check
curl $BASE_URL/health

# List projects
curl -H "X-DTSI-ApiKey: $API_KEY" \
  "$BASE_URL/SI/Subscribe/Projects"

# Get specific project
curl -H "X-DTSI-ApiKey: $API_KEY" \
  "$BASE_URL/SI/Subscribe/Projects?id=proj-001"

# Pagination
curl -H "X-DTSI-ApiKey: $API_KEY" \
  "$BASE_URL/SI/Subscribe/Projects?pageNumber=1&pageSize=1"

# Search
curl -H "X-DTSI-ApiKey: $API_KEY" \
  "$BASE_URL/SI/Subscribe/Projects?searchText=conference"
```

---

## Test Coverage

### Current Coverage

| Category | Coverage | Tests |
|:---------|:---------|:------|
| Authentication | 95%+ | Header validation, signature verification |
| Client Operations | 90%+ | CRUD, pagination, error handling |
| Project Operations | 90%+ | CRUD, archiving, analytics |
| Catalog Operations | 85%+ | Search, retrieval |
| Task Operations | 85%+ | CRUD, filtering |
| Service Orders | 80%+ | CRUD, listing |
| Purchase Orders | 80%+ | Retrieval, listing |
| Health Checks | 95%+ | Status, diagnostics |
| Rate Limiting | 90%+ | Throttling, limits |
| Error Handling | 90%+ | Various error scenarios |

### View Coverage Report

```bash
npm run test:coverage
```

Generates HTML report in `coverage/` directory:

```bash
# Open coverage report
open coverage/index.html
# or
start coverage/index.html  # Windows
```

---

## Testing Specific Scenarios

### Authentication Testing

```bash
# Should fail (no API key)
curl http://localhost:3456/SI/Subscribe/Projects

# Should succeed
curl -H "X-DTSI-ApiKey: test-api-key" \
  http://localhost:3456/SI/Subscribe/Projects

# Should fail (wrong key)
curl -H "X-DTSI-ApiKey: wrong-key" \
  http://localhost:3456/SI/Subscribe/Projects
```

### Error Handling

```bash
# 404 Not Found
curl -H "X-DTSI-ApiKey: test-api-key" \
  "http://localhost:3456/SI/Subscribe/Projects?id=nonexistent"

# 400 Bad Request (invalid parameters)
curl -X POST \
  -H "X-DTSI-ApiKey: test-api-key" \
  -H "Content-Type: application/json" \
  -d '{"invalid": "data"}' \
  http://localhost:3456/SI/Publish/Projects
```

### Rate Limiting

```bash
# Send 110 requests rapidly (should trigger rate limiting)
for i in {1..110}; do
  curl -s -H "X-DTSI-ApiKey: test-api-key" \
    http://localhost:3456/SI/Subscribe/Projects > /dev/null &
done
wait
```

### Project Analytics

```bash
# Get project with items for profitability analysis
curl -H "X-DTSI-ApiKey: test-api-key" \
  "http://localhost:3456/SI/Subscribe/Projects?id=proj-001"
```

Expected response includes:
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

---

## Continuous Integration

The GitHub Actions workflow automatically:

1. Runs on Node.js 18.x, 20.x, 22.x
2. Executes linting
3. Builds the project
4. Runs all tests
5. Generates coverage reports
6. Verifies build output

### CI Status

![CI](https://github.com/Saml1211/pavs-dtools-mcp/workflows/CI/badge.svg)

---

## Testing Checklist

Before submitting changes:

- [ ] Unit tests pass (`npm run test:run`)
- [ ] Linting passes (`npm run lint`)
- [ ] Build succeeds (`npm run build`)
- [ ] Integration tests pass (with mock API)
- [ ] Coverage maintained or improved
- [ ] Manual testing with MCP Inspector
- [ ] Documentation updated

---

## Troubleshooting Tests

### Tests failing with "Cannot find module"

```bash
# Clean install
rm -rf node_modules dist
npm install
npm run build
npm run test:run
```

### Mock server connection refused

```bash
# Check if mock server is running
curl http://localhost:3456/health

# If not running, start it
node mock-api/server.js &

# Or use different port
MOCK_API_PORT=3457 node mock-api/server.js
```

### Test timeouts

```bash
# Run with longer timeout
npm run test:run -- --timeout=30000
```

### Coverage not generating

```bash
# Ensure coverage directory exists
mkdir -p coverage

# Run with explicit reporter
npm run test:coverage -- --reporter=html
```

---

## Next Steps

- [Installation Guide](installation)
- [Configuration Reference](configuration)
- [Tool Reference](tools)
- [Development Guide](development)
