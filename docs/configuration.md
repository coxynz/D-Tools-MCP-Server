---
layout: default
title: Configuration
nav_order: 4
description: "Configuration reference for PAVS D-Tools MCP server"
permalink: /configuration
---

# Configuration Reference
{: .no_toc }

Complete reference for all configuration options and environment variables.
{: .fs-6 .fw-300 }

## Table of Contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Environment Variables

All configuration is handled through environment variables, loaded from a `.env` file or the system environment.

### Required Variables

| Variable | Description | Example |
|:---------|:------------|:--------|
| `DTOOLS_API_URL` | Base URL for D-Tools SI API | `https://api.d-tools.com` |
| `DTOOLS_API_KEY` | Your D-Tools API key | `your-api-key-here` |

### Optional Variables

| Variable | Description | Default | Options |
|:---------|:------------|:--------|:--------|
| `LOG_LEVEL` | Logging verbosity | `info` | `trace`, `debug`, `info`, `warn`, `error`, `fatal` |
| `WEBHOOK_PORT` | Port for webhook listener | (disabled) | Any valid port number |
| `WEBHOOK_SECRET` | Secret for webhook signature | (none) | Any string |

---

## Configuration File

Create a `.env` file in the project root:

```env
# =============================================================================
# Required Settings
# =============================================================================

# D-Tools System Integrator API base URL
DTOOLS_API_URL=https://api.d-tools.com

# Your API key from D-Tools SI Client
# Get this from: D-Tools SI Client > Settings > API
DTOOLS_API_KEY=your-dtools-api-key-here

# =============================================================================
# Optional Settings
# =============================================================================

# Log level - controls verbosity of logs
# trace:   Everything including detailed debug info
# debug:   Debug information and above
# info:    General information (default)
# warn:    Warnings and errors only
# error:   Errors only
# fatal:   Critical errors only
LOG_LEVEL=info

# =============================================================================
# Webhook Settings (Optional)
# =============================================================================

# Enable webhook listener by setting a port
# WEBHOOK_PORT=3000

# Secret for verifying webhook signatures (HMAC SHA-256)
# WEBHOOK_SECRET=your-super-secret-signing-key
```

---

## Validation

Configuration is validated at startup using [Zod](https://zod.dev/). Invalid configuration will cause the server to exit with an error message.

### Validation Schema

```typescript
const ConfigSchema = z.object({
  DTOOLS_API_URL: z.string().url(),
  DTOOLS_API_KEY: z.string().min(1),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
    .default('info'),
  WEBHOOK_PORT: z.string().regex(/^\d+$/).optional(),
  WEBHOOK_SECRET: z.string().optional(),
});
```

### Common Validation Errors

| Error | Cause | Solution |
|:------|:------|:---------|
| `DTOOLS_API_URL must be a valid URL` | Missing protocol or invalid URL | Use `https://api.d-tools.com` |
| `DTOOLS_API_KEY is required` | Empty or missing API key | Add your API key to `.env` |
| `LOG_LEVEL must be one of...` | Invalid log level | Use one of: trace, debug, info, warn, error, fatal |
| `WEBHOOK_PORT must be a numeric string` | Non-numeric port | Use `"3000"` not `"abc"` |

---

## Getting Your D-Tools API Key

1. Open **D-Tools System Integrator** desktop client
2. Navigate to **Settings** → **API Integration**
3. Click **Generate API Key**
4. Copy the key to your `.env` file

{: .warning }
> Keep your API key secret! Never commit it to version control.

---

## Logging Configuration

### Log Levels Explained

| Level | Description | Use Case |
|:------|:------------|:---------|
| `trace` | Ultra-detailed tracing | Deep debugging |
| `debug` | Detailed debug information | Development |
| `info` | General operational information | Production (default) |
| `warn` | Warning conditions | Production |
| `error` | Error conditions | Production |
| `fatal` | Critical system failures | Production |

### Log Format

Logs are output as JSON to stderr:

```json
{
  "level": 30,
  "time": 1705312000000,
  "pid": 12345,
  "hostname": "server-name",
  "msg": "D-Tools MCP server started"
}
```

### Sensitive Data Redaction

The logger automatically redacts sensitive information:

- `X-DTSI-ApiKey` header
- `Authorization` headers
- Webhook secrets

---

## Webhook Configuration

### Enabling Webhooks

To receive webhook events from D-Tools SI:

1. Set `WEBHOOK_PORT` to a valid port number
2. Optionally set `WEBHOOK_SECRET` for signature verification
3. Configure the webhook URL in D-Tools SI:
   ```
   http://your-server:WEBHOOK_PORT/webhook
   ```

### Webhook Security

When `WEBHOOK_SECRET` is set, the server verifies:

- `x-signature` header using HMAC SHA-256
- Request timestamp (if provided)

Example webhook handler:

```typescript
import { registerWebhookHandler } from './lib/webhook-handlers.js';

registerWebhookHandler('project.created', (payload) => {
  console.log('New project created:', payload.projectId);
});
```

---

## Docker Configuration

### Environment Variables in Docker

```bash
docker run -it --rm \
  -e DTOOLS_API_URL=https://api.d-tools.com \
  -e DTOOLS_API_KEY=your-api-key \
  -e LOG_LEVEL=warn \
  -e WEBHOOK_PORT=3000 \
  -e WEBHOOK_SECRET=secret \
  -p 3000:3000 \
  pavs-dtools-mcp
```

### Using .env File with Docker

```bash
docker run -it --rm \
  --env-file .env \
  -p 3000:3000 \
  pavs-dtools-mcp
```

---

## Production Configuration

### Recommended Production Settings

```env
# Production D-Tools API
DTOOLS_API_URL=https://api.d-tools.com

# Your production API key
DTOOLS_API_KEY=your-production-api-key

# Reduce log verbosity in production
LOG_LEVEL=warn

# Enable webhooks if needed
WEBHOOK_PORT=3000
WEBHOOK_SECRET=your-production-webhook-secret
```

### Security Best Practices

1. **Use strong API keys** - Rotate keys regularly
2. **Enable webhook secrets** - Prevents spoofing
3. **Run as non-root user** - Docker image includes `nodejs` user
4. **Limit log access** - Logs may contain sensitive data
5. **Use HTTPS** - Always use `https://` for API URLs

---

## Testing Configuration

For testing without real D-Tools access:

```env
# Use mock API server
DTOOLS_API_URL=http://localhost:3456
DTOOLS_API_KEY=test-api-key
LOG_LEVEL=debug
```

See the [Testing Guide](testing) for more details.

---

## Configuration Troubleshooting

### Environment variables not loading

```bash
# Verify .env file exists
ls -la .env

# Check file contents (mask sensitive values)
cat .env | sed 's/DTOOLS_API_KEY=.*/DTOOLS_API_KEY=***/'
```

### Variables from system environment

The server reads from `process.env` first, then `.env` file. System environment variables take precedence.

```bash
# Override .env with system env
DTOOLS_API_KEY=different-key npm start
```

### Debugging configuration

Set `LOG_LEVEL=debug` to see configuration details at startup (note: API key will be redacted).
