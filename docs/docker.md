# Docker Support for pavs-dtools-mcp

This document describes how to run the D-Tools MCP server using Docker.

## Table of Contents

- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Available Scripts](#available-scripts)
- [Services](#services)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

## Overview

The Docker setup includes:

- **Multi-stage build**: Minimizes image size by separating build and runtime
- **Security**: Runs as non-root user with read-only filesystem
- **Health checks**: Built-in health monitoring
- **Mock API**: Optional service for development/testing

## Prerequisites

- Docker Engine 20.10+ or Docker Desktop
- Docker Compose 2.0+
- Node.js 18+ (for local builds)

## Quick Start

### 1. Configure Environment

Copy the example environment file and customize:

```bash
cp .env.example .env
```

Edit `.env` with your D-Tools API credentials:

```env
DTOOLS_BASE_URL=https://api.d-tools.com
DTOOLS_API_KEY=your-api-key
DTOOLS_WEBHOOK_SECRET=your-webhook-secret
LOG_LEVEL=info
```

### 2. Build and Run

Using npm scripts:

```bash
# Build the Docker image
npm run docker:build

# Run the MCP server
npm run docker:run

# Or use Docker Compose
npm run docker:compose
```

Using Docker commands directly:

```bash
# Build
docker build -t pavs-dtools-mcp:latest .

# Run with environment file
docker run --rm -it --env-file .env pavs-dtools-mcp:latest

# Run with specific environment variables
docker run --rm -it \
  -e DTOOLS_API_KEY=your-key \
  -e DTOOLS_BASE_URL=https://api.d-tools.com \
  pavs-dtools-mcp:latest
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DTOOLS_BASE_URL` | D-Tools API base URL | `https://api.d-tools.com` |
| `DTOOLS_API_KEY` | Your D-Tools API key | *(required)* |
| `DTOOLS_WEBHOOK_SECRET` | Secret for webhook verification | *(optional)* |
| `PORT` | Port for webhook server | `3000` |
| `LOG_LEVEL` | Logging level | `info` |
| `MOCK_API_PORT` | Port for mock API | `3456` |
| `MCP_WEBHOOK_PORT` | Host port for MCP webhooks | `3000` |

### Docker Compose Profiles

The `docker-compose.yml` supports different profiles for various use cases:

| Profile | Services Started | Use Case |
|---------|------------------|----------|
| *(default)* | `mcp-server` only | Production/Standard usage |
| `mock` | `mcp-server` + `mock-api` | Testing with mock API |
| `dev` | `mcp-server` + `mock-api` | Development environment |
| `testing` | `mock-api` only | Running tests against mock |

Start with a specific profile:

```bash
# With mock API
docker-compose --profile mock up -d

# Development mode
docker-compose --profile dev up -d

# Just the mock API for testing
docker-compose --profile testing up -d mock-api
```

## Available Scripts

The following npm scripts are available for Docker operations:

```bash
# Build Docker image
npm run docker:build

# Run container interactively
npm run docker:run

# Start with Docker Compose (MCP server only)
npm run docker:compose

# Start with mock API
npm run docker:compose:mock

# Start in development mode
npm run docker:compose:dev

# Stop all services
npm run docker:compose:down

# View logs
npm run docker:compose:logs

# Clean up (remove containers, volumes, and images)
npm run docker:clean
```

## Services

### MCP Server (`mcp-server`)

The main MCP server that communicates via stdio.

- **Image**: `pavs-dtools-mcp:latest`
- **Port**: `3000` (webhook, optional)
- **User**: `nodejs` (non-root)
- **Volumes**: `mcp-logs` for persistent logs

### Mock API (`mock-api`)

Optional mock D-Tools API for development and testing.

- **Image**: `pavs-dtools-mcp-mock-api:latest`
- **Port**: `3456`
- **User**: `mockapi` (non-root)
- **API Key**: `test-api-key`

To use the mock API with the MCP server:

```bash
# 1. Start mock API
docker-compose --profile mock up -d

# 2. Or set environment to point to mock
docker run --rm -it \
  -e DTOOLS_BASE_URL=http://mock-api:3456 \
  -e DTOOLS_API_KEY=test-api-key \
  --network pavs-dtools-mcp_mcp-network \
  pavs-dtools-mcp:latest
```

## Production Deployment

### Security Considerations

1. **Non-root user**: The container runs as `nodejs` user (UID 1001)
2. **Read-only filesystem**: The root filesystem is mounted read-only
3. **No new privileges**: Prevents privilege escalation
4. **Resource limits**: CPU and memory limits are configured

### Example Production Compose

```yaml
version: '3.8'

services:
  mcp-server:
    image: pavs-dtools-mcp:latest
    restart: always
    environment:
      - DTOOLS_BASE_URL=${DTOOLS_BASE_URL}
      - DTOOLS_API_KEY=${DTOOLS_API_KEY}
      - DTOOLS_WEBHOOK_SECRET=${DTOOLS_WEBHOOK_SECRET}
      - LOG_LEVEL=warn
    volumes:
      - /host/logs:/app/logs
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 256M
```

### Running with External Networks

To integrate with other Docker services:

```yaml
services:
  mcp-server:
    image: pavs-dtools-mcp:latest
    networks:
      - existing-network

networks:
  existing-network:
    external: true
```

## Troubleshooting

### Container Won't Start

Check logs:

```bash
docker logs pavs-dtools-mcp-server
docker-compose logs mcp-server
```

### Permission Issues

Ensure the logs volume has correct permissions:

```bash
docker run --rm -v mcp-logs:/app/logs pavs-dtools-mcp:latest \
  sh -c "chown -R nodejs:nodejs /app/logs"
```

### API Connection Issues

Test connectivity from within the container:

```bash
docker exec -it pavs-dtools-mcp-server sh
wget -qO- http://mock-api:3456/health
```

### Rebuilding After Code Changes

```bash
# Force rebuild
docker-compose build --no-cache
docker-compose up -d

# Or with npm
npm run docker:build
npm run docker:compose
```

### Image Size Optimization

The multi-stage build produces a minimal image. Check size with:

```bash
docker images pavs-dtools-mcp:latest
```

Expected size: ~150-200MB (compared to ~1GB+ for full Node image).

---

For more information, see the [README.md](../README.md) or open an issue.
