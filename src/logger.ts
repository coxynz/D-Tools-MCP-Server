import pino from 'pino';
import config from './config.js';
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
const baseLogger = pino({
  level: config.LOG_LEVEL,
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

/**
 * Create a child logger with request context.
 *
 * This function returns a logger that automatically includes request
 * context fields (requestId, duration) in every log entry.
 */
function createContextualLogger() {
  const context = getLogContext();
  if (Object.keys(context).length > 0) {
    return baseLogger.child(context);
  }
  return baseLogger;
}

/**
 * Proxy logger that dynamically includes request context.
 *
 * This logger proxy creates a child logger with request context
 * on each log call, ensuring request tracing information is
 * always up-to-date.
 */
const logger = new Proxy(baseLogger, {
  get(target, prop: string) {
    const value = target[prop as keyof typeof target];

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