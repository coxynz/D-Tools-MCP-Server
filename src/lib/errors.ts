/**
 * Custom error classes for D-Tools MCP server.
 * Provides structured error handling with error codes and types.
 */

export enum ErrorCode {
  // Configuration errors
  CONFIG_MISSING = 'CONFIG_MISSING',
  CONFIG_INVALID = 'CONFIG_INVALID',

  // API errors
  API_UNAUTHORIZED = 'API_UNAUTHORIZED',
  API_NOT_FOUND = 'API_NOT_FOUND',
  API_RATE_LIMITED = 'API_RATE_LIMITED',
  API_SERVER_ERROR = 'API_SERVER_ERROR',
  API_NETWORK_ERROR = 'API_NETWORK_ERROR',

  // Validation errors
  VALIDATION_ERROR = 'VALIDATION_ERROR',

  // Tool errors
  TOOL_EXECUTION_ERROR = 'TOOL_EXECUTION_ERROR',
  TOOL_NOT_FOUND = 'TOOL_NOT_FOUND',

  // Webhook errors
  WEBHOOK_INVALID_SIGNATURE = 'WEBHOOK_INVALID_SIGNATURE',
  WEBHOOK_PARSE_ERROR = 'WEBHOOK_PARSE_ERROR',
}

/**
 * Base error class for D-Tools MCP server errors
 */
export class DToolsError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    code: ErrorCode,
    statusCode: number = 500,
    isOperational: boolean = true
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Configuration-related errors
 */
export class ConfigError extends DToolsError {
  constructor(message: string, code: ErrorCode = ErrorCode.CONFIG_INVALID) {
    super(message, code, 500, true);
  }
}

/**
 * API-related errors from D-Tools SI
 */
export class APIError extends DToolsError {
  public readonly response?: any;

  constructor(
    message: string,
    code: ErrorCode = ErrorCode.API_SERVER_ERROR,
    statusCode: number = 500,
    response?: any
  ) {
    super(message, code, statusCode, true);
    this.response = response;
  }

  static fromStatus(status: number, message?: string, response?: any): APIError {
    switch (status) {
      case 401:
        return new APIError(
          message || 'Unauthorized - check your API key',
          ErrorCode.API_UNAUTHORIZED,
          401,
          response
        );
      case 404:
        return new APIError(
          message || 'Resource not found',
          ErrorCode.API_NOT_FOUND,
          404,
          response
        );
      case 429:
        return new APIError(
          message || 'Rate limit exceeded',
          ErrorCode.API_RATE_LIMITED,
          429,
          response
        );
      default:
        if (status >= 500) {
          return new APIError(
            message || 'D-Tools API server error',
            ErrorCode.API_SERVER_ERROR,
            status,
            response
          );
        }
        return new APIError(
          message || 'API request failed',
          ErrorCode.API_SERVER_ERROR,
          status,
          response
        );
    }
  }
}

/**
 * Validation errors for tool inputs
 */
export class ValidationError extends DToolsError {
  public readonly errors: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    errors: Array<{ path: string; message: string }> = []
  ) {
    super(message, ErrorCode.VALIDATION_ERROR, 400, true);
    this.errors = errors;
  }
}

/**
 * Tool execution errors
 */
export class ToolError extends DToolsError {
  public readonly toolName: string;

  constructor(toolName: string, message: string, cause?: Error) {
    super(
      `Tool '${toolName}' failed: ${message}`,
      ErrorCode.TOOL_EXECUTION_ERROR,
      500,
      true
    );
    this.toolName = toolName;
    if (cause) {
      this.stack += '\nCaused by: ' + cause.stack;
    }
  }
}

/**
 * Webhook-related errors
 */
export class WebhookError extends DToolsError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.WEBHOOK_PARSE_ERROR,
    statusCode: number = 400
  ) {
    super(message, code, statusCode, true);
  }
}

/**
 * Type guard to check if an error is a DToolsError
 */
export function isDToolsError(error: unknown): error is DToolsError {
  return error instanceof DToolsError;
}

/**
 * Helper to safely extract error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Unknown error occurred';
}

/**
 * Extract the most useful message from a caught error. Axios only surfaces
 * "Request failed with status code 400" by default -- the D-Tools API's
 * actual validation reason lives in the response body, which this pulls out
 * instead of leaving callers blind to it.
 */
export function formatApiError(error: unknown): string {
  const err = error as { message?: string; response?: { data?: unknown } };
  const data = err?.response?.data as
    | string
    | { message?: string; Message?: string; error?: string }
    | undefined;

  if (data) {
    const detail =
      typeof data === 'string'
        ? data
        : data.message || data.Message || data.error || JSON.stringify(data);
    return `${err.message} — ${detail}`;
  }

  return getErrorMessage(error);
}

/**
 * Helper to convert unknown error to DToolsError
 */
export function toDToolsError(error: unknown): DToolsError {
  if (isDToolsError(error)) {
    return error;
  }
  if (error instanceof Error) {
    return new DToolsError(
      error.message,
      ErrorCode.TOOL_EXECUTION_ERROR,
      500,
      false
    );
  }
  return new DToolsError(
    String(error),
    ErrorCode.TOOL_EXECUTION_ERROR,
    500,
    false
  );
}
