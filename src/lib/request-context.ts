import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';

/**
 * Request context for tracing and logging.
 *
 * This module provides async-local storage for request-scoped data,
 * enabling request ID tracking across asynchronous operations without
 * explicit parameter passing.
 */

export interface RequestContext {
  /** Unique request identifier for tracing */
  requestId: string;
  /** Timestamp when the request started */
  startTime: number;
  /** Additional metadata for the request */
  metadata: Record<string, unknown>;
}

const asyncLocalStorage = new AsyncLocalStorage<RequestContext>();

/**
 * Generate a new request ID.
 *
 * Creates a UUID v4 for unique request identification.
 */
export function generateRequestId(): string {
  return randomUUID();
}

/**
 * Run a function within a request context.
 *
 * This establishes an async context that persists through all
 * asynchronous operations within the callback.
 *
 * @param context - The request context to establish
 * @param callback - Function to run within the context
 * @returns The result of the callback function
 *
 * @example
 * ```typescript
 * const result = await runWithContext(
 *   { requestId: generateRequestId(), startTime: Date.now(), metadata: {} },
 *   async () => {
 *     // All code here can access getCurrentContext()
 *     return await processRequest();
 *   }
 * );
 * ```
 */
export function runWithContext<T>(
  context: RequestContext,
  callback: () => T | Promise<T>
): T | Promise<T> {
  return asyncLocalStorage.run(context, callback);
}

/**
 * Get the current request context.
 *
 * Returns undefined if called outside of a request context.
 */
export function getCurrentContext(): RequestContext | undefined {
  return asyncLocalStorage.getStore();
}

/**
 * Get the current request ID.
 *
 * Returns 'unknown' if called outside of a request context.
 */
export function getRequestId(): string {
  return getCurrentContext()?.requestId ?? 'unknown';
}

/**
 * Add metadata to the current request context.
 *
 * @param key - Metadata key
 * @param value - Metadata value
 * @returns true if metadata was added, false if no context exists
 */
export function setMetadata(key: string, value: unknown): boolean {
  const context = getCurrentContext();
  if (context) {
    context.metadata[key] = value;
    return true;
  }
  return false;
}

/**
 * Get metadata from the current request context.
 *
 * @param key - Metadata key
 * @returns The metadata value or undefined
 */
export function getMetadata(key: string): unknown | undefined {
  return getCurrentContext()?.metadata[key];
}

/**
 * Get request duration in milliseconds.
 *
 * @returns Duration since request started, or 0 if no context
 */
export function getRequestDuration(): number {
  const context = getCurrentContext();
  if (context) {
    return Date.now() - context.startTime;
  }
  return 0;
}

/**
 * Create a child logger with request context bound.
 *
 * This helper creates a logger mixin that includes the request ID
 * and duration in every log entry.
 *
 * @returns Object with request context fields for logging
 */
export function getLogContext(): Record<string, unknown> {
  const context = getCurrentContext();
  if (context) {
    return {
      requestId: context.requestId,
      requestDurationMs: Date.now() - context.startTime,
      ...context.metadata,
    };
  }
  return {};
}
