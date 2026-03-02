// Ambient type declarations to satisfy TypeScript when running without
// @types dependencies.  These declarations are intentionally loose –
// everything is typed as `any` to avoid compile errors.  When using the
// real SDK and dependencies, you should remove this file and install
// appropriate type definitions.

declare module '@modelcontextprotocol/sdk/server/mcp.js' {
  export class McpServer {
    constructor(options?: any);
    tool(name: string, schema: any, handler: any): void;
    resource(...args: any[]): void;
    connect(transport: any): Promise<void>;
  }
}

declare module '@modelcontextprotocol/sdk/server/stdio.js' {
  export class StdioServerTransport {
    connect(): Promise<void>;
  }
}

declare module 'axios' {
  const axios: any;
  export default axios;
}

declare module 'axios-retry' {
  const axiosRetry: any;
  export default axiosRetry;
}

declare module 'pino' {
  function pino(options?: any): any;
  export default pino;
}

declare module 'zod' {
  const z: any;
  export default z;
}

declare module 'dotenv' {
  const config: any;
  export default { config };
}

declare module 'crypto' {
  export function createHmac(algorithm: string, key: string): any;
  export function timingSafeEqual(a: any, b: any): boolean;
}

declare module 'http' {
  const http: any;
  export default http;
}

declare var process: any;
declare var Buffer: any;