# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- **Critical:** All 23 MCP tools were receiving the MCP request context instead of
  user-provided arguments. Root cause: passing `z.object({...})` as the schema
  argument to `server.tool()` caused the SDK to treat it as annotations rather than
  `inputSchema`, so every D-Tools API call received `undefined` for all fields.
  Fixed by passing a raw-shape object `{ field: z.schema() }` as the third arg.
- Tool descriptions were never set (same registration bug); all 23 tools now have
  description strings so LLM clients can discover and invoke them correctly.

### Added
- Comprehensive offline test suite expanded from 80 to 172+ tests:
  - `mcp-protocol.test.ts` — end-to-end tool dispatch via InMemoryTransport
  - `tool-logic.test.ts` — profitability and equipment-summary arithmetic
  - Per-category dispatch suites for clients, catalogs, tasks, service orders,
    and purchase orders (all offline, no mock API server required)
  - `health.test.ts` — 9 tests covering API failure, config validation,
    webhook/rate-limiter reporting, and server-status shape
- `.env.example` with inline comments for every supported environment variable
- `test:unit`, `test:mcp`, `test:all`, and `test:ci` npm scripts

### Changed
- Updated MCP SDK from 0.5.1 to 1.27.1
- Updated all dependencies to latest secure versions
- CI pipeline simplified: single Node 20 job, added `tsc --noEmit` step,
  merged separate build job, added coverage artifact upload
- `tsconfig.json`: excluded `src/__tests__` so SDK v1.27 unknown return types
  do not cause `TS18046` errors (Vitest type-checks tests separately)
- TypeScript badge updated to reflect installed version 5.9

### Fixed (earlier unreleased)
- Removed all citation artifacts from codebase
- Fixed security vulnerabilities in dependencies
- Fixed Config type from `any` to proper TypeScript interface
- Improved auth signature verification with length check
- Fixed lint and format scripts in package.json

## [1.0.0] - 2026-03-03

### Added
- Initial release of D-Tools MCP Server
- 23 MCP tools for D-Tools System Integrator
  - Project management (get, list, create, update, archive, analyze)
  - Client management (get, list, create, update)
  - Catalog search and retrieval
  - Task management (get, list, create, update)
  - Service order management
  - Purchase order management
- TypeScript implementation with strict type checking
- Zod validation for all tool inputs
- Pino logging with sensitive data redaction
- Axios client with retry logic
- Webhook server with HMAC signature verification
- Environment configuration with validation
- MIT license
