import { describe, it, expect } from 'vitest';
import {
  DToolsError,
  ConfigError,
  APIError,
  ValidationError,
  ToolError,
  WebhookError,
  ErrorCode,
  isDToolsError,
  getErrorMessage,
  toDToolsError,
} from '../lib/errors.js';

describe('Error Classes', () => {
  describe('DToolsError', () => {
    it('should create base error with correct properties', () => {
      const error = new DToolsError('Test message', ErrorCode.API_SERVER_ERROR, 500, true);
      expect(error.message).toBe('Test message');
      expect(error.code).toBe(ErrorCode.API_SERVER_ERROR);
      expect(error.statusCode).toBe(500);
      expect(error.isOperational).toBe(true);
    });

    it('should capture stack trace', () => {
      const error = new DToolsError('Test', ErrorCode.CONFIG_MISSING);
      expect(error.stack).toBeDefined();
    });
  });

  describe('ConfigError', () => {
    it('should create config error', () => {
      const error = new ConfigError('Missing API key');
      expect(error.message).toBe('Missing API key');
      expect(error.code).toBe(ErrorCode.CONFIG_INVALID);
      expect(error.statusCode).toBe(500);
    });

    it('should accept custom error code', () => {
      const error = new ConfigError('Missing config', ErrorCode.CONFIG_MISSING);
      expect(error.code).toBe(ErrorCode.CONFIG_MISSING);
    });
  });

  describe('APIError', () => {
    it('should create API error', () => {
      const error = new APIError('API failed', ErrorCode.API_SERVER_ERROR, 500);
      expect(error.message).toBe('API failed');
      expect(error.code).toBe(ErrorCode.API_SERVER_ERROR);
    });

    it('should include response data', () => {
      const response = { error: 'Not found' };
      const error = new APIError('Not found', ErrorCode.API_NOT_FOUND, 404, response);
      expect(error.response).toEqual(response);
    });

    describe('fromStatus', () => {
      it('should create unauthorized error for 401', () => {
        const error = APIError.fromStatus(401);
        expect(error.code).toBe(ErrorCode.API_UNAUTHORIZED);
        expect(error.statusCode).toBe(401);
      });

      it('should create not found error for 404', () => {
        const error = APIError.fromStatus(404);
        expect(error.code).toBe(ErrorCode.API_NOT_FOUND);
        expect(error.statusCode).toBe(404);
      });

      it('should create rate limit error for 429', () => {
        const error = APIError.fromStatus(429);
        expect(error.code).toBe(ErrorCode.API_RATE_LIMITED);
        expect(error.statusCode).toBe(429);
      });

      it('should create server error for 500', () => {
        const error = APIError.fromStatus(500);
        expect(error.code).toBe(ErrorCode.API_SERVER_ERROR);
        expect(error.statusCode).toBe(500);
      });
    });
  });

  describe('ValidationError', () => {
    it('should create validation error', () => {
      const error = new ValidationError('Invalid input');
      expect(error.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(error.statusCode).toBe(400);
    });

    it('should include validation errors', () => {
      const errors = [{ path: 'name', message: 'Required' }];
      const error = new ValidationError('Invalid input', errors);
      expect(error.errors).toEqual(errors);
    });
  });

  describe('ToolError', () => {
    it('should create tool error', () => {
      const error = new ToolError('get_project', 'Failed to fetch');
      expect(error.toolName).toBe('get_project');
      expect(error.message).toContain('get_project');
      expect(error.message).toContain('Failed to fetch');
      expect(error.code).toBe(ErrorCode.TOOL_EXECUTION_ERROR);
    });

    it('should include cause in stack', () => {
      const cause = new Error('Original error');
      const error = new ToolError('get_project', 'Failed', cause);
      expect(error.stack).toContain('Caused by');
    });
  });

  describe('WebhookError', () => {
    it('should create webhook error', () => {
      const error = new WebhookError('Invalid signature');
      expect(error.code).toBe(ErrorCode.WEBHOOK_PARSE_ERROR);
      expect(error.statusCode).toBe(400);
    });

    it('should accept custom error code', () => {
      const error = new WebhookError('Invalid signature', ErrorCode.WEBHOOK_INVALID_SIGNATURE, 401);
      expect(error.code).toBe(ErrorCode.WEBHOOK_INVALID_SIGNATURE);
      expect(error.statusCode).toBe(401);
    });
  });

  describe('Error Utilities', () => {
    describe('isDToolsError', () => {
      it('should return true for DToolsError', () => {
        const error = new DToolsError('Test', ErrorCode.CONFIG_MISSING);
        expect(isDToolsError(error)).toBe(true);
      });

      it('should return true for subclasses', () => {
        const error = new ConfigError('Test');
        expect(isDToolsError(error)).toBe(true);
      });

      it('should return false for regular Error', () => {
        const error = new Error('Test');
        expect(isDToolsError(error)).toBe(false);
      });

      it('should return false for non-errors', () => {
        expect(isDToolsError('string')).toBe(false);
        expect(isDToolsError(null)).toBe(false);
        expect(isDToolsError(undefined)).toBe(false);
      });
    });

    describe('getErrorMessage', () => {
      it('should extract message from Error', () => {
        const error = new Error('Test message');
        expect(getErrorMessage(error)).toBe('Test message');
      });

      it('should return string as-is', () => {
        expect(getErrorMessage('string error')).toBe('string error');
      });

      it('should return default for unknown', () => {
        expect(getErrorMessage(null)).toBe('Unknown error occurred');
        expect(getErrorMessage(123)).toBe('Unknown error occurred');
      });
    });

    describe('toDToolsError', () => {
      it('should return DToolsError as-is', () => {
        const original = new DToolsError('Test', ErrorCode.CONFIG_MISSING);
        const converted = toDToolsError(original);
        expect(converted).toBe(original);
      });

      it('should convert Error to DToolsError', () => {
        const error = new Error('Test error');
        const converted = toDToolsError(error);
        expect(isDToolsError(converted)).toBe(true);
        expect(converted.message).toBe('Test error');
      });

      it('should convert string to DToolsError', () => {
        const converted = toDToolsError('string error');
        expect(isDToolsError(converted)).toBe(true);
        expect(converted.message).toBe('string error');
      });
    });
  });
});
