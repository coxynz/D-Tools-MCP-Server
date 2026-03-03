# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Comprehensive test suite with Vitest (80 tests)
- GitHub Actions CI/CD workflow
- Custom error classes with structured error handling
- Rate limiter with token bucket algorithm
- Webhook event handlers for all entity types
- Detailed JSDoc documentation for all tool modules

### Changed
- Updated MCP SDK from 0.5.1 to 1.27.1
- Updated all dependencies to latest secure versions
- Fixed Config type from `any` to proper TypeScript interface
- Improved auth signature verification with length check

### Fixed
- Removed all citation artifacts from codebase
- Fixed security vulnerabilities in dependencies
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
