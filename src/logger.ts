import pino from 'pino';
import { getConfig } from './config.js';
import { getLogContext } from './lib/request-context.js';

/**
 * Create a Pino logger instance configured via the LOG_LEVEL environment
 * variable.  We use redaction to prevent sensitive headers or tokens from
 * appearing in log output.  Structured logs are emitted by default; use
 * `pino-pretty` at the CLI when debugging locally.
 *
 * The logger automatically includes request context (requestId, duration)
 * when used within a request context established by `runWithContext()`.
 */
let baseLogger: any | null = null;

function getBaseLogger(): any {
  if (!baseLogger) {
    baseLogger = pino({
      level: getConfig().LOG_LEVEL,
      // MCP servers MUST keep stdout reserved exclusively for the JSON-RPC
      // protocol stream. Pino's inline `destination` option misbehaves in
      // this environment (always writes to stdout), so we use a `pino/file`
      // transport targeting fd 2 — verified to route logs to stderr, keeping
      // stdout clean for the MCP client (e.g. Hermes).
      transport: {
        target: 'pino/file',
        options: { destination: 2 },
      },
      redact: {
        paths: [
          'req.headers.x-dtsi-apikey',
          'req.headers.authorization',
          'headers.x-dtsi-apikey',
          'headers.authorization',
        ],
        censor: '***',
      },
      base: {
        pid: process.pid,
        nodeVersion: process.version,
      },
    });
  }
  return baseLogger;
}

/**
 * Create a child logger with request context.
 *
 * This function returns a logger that automatically includes request
 * context fields (requestId, duration) in every log entry.
 */
function createContextualLogger(): any {
  const context = getLogContext();
  if (Object.keys(context).length > 0) {
    return getBaseLogger().child(context);
  }
  return getBaseLogger();
}

/**
 * Proxy logger that dynamically includes request context.
 *
 * This logger proxy creates a child logger with request context
 * on each log call, ensuring request tracing information is
 * always up-to-date.
 */
const logger = new Proxy({} as any, {
  get(target, prop: string) {
    const value = getBaseLogger()[prop];

    // If it's a log method (trace, debug, info, warn, error, fatal), bind context
    if (typeof value === 'function' && ['trace', 'debug', 'info', 'warn', 'error', 'fatal'].includes(prop)) {
      return function (...args: any[]) {
        const contextualLogger = createContextualLogger();
        return (contextualLogger[prop as keyof typeof contextualLogger] as Function).apply(contextualLogger, args);
      };
    }

    return value;
  },
});

export default logger;
