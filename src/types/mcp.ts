/**
 * Simplified types describing the content returned from MCP tools.
 * Tools return an array of content items which may contain text or
 * references to files (attachments).  These interfaces mirror the shape
 * expected by the Model Context Protocol SDK.
 */

export interface MCPContent {
  /** Type of the content: currently we only emit text responses. */
  type: 'text' | 'file';
  /** Plain text to return to the client. */
  text?: string;
  /** File identifier for attachments; used when type is 'file'. */
  fileId?: string;
  /** MIME type of the file attachment. */
  mediaType?: string;
}

export interface ToolResponse {
  content: MCPContent[];
}