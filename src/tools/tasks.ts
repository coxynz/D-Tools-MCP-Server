import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { Task } from '../types/dtools.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register task tools.  Tasks represent scheduled activities within a
 * project and can be created, updated or listed.  These tools map to
 * corresponding endpoints in the D‑Tools SI API.【935856672712347†L160-L200】
 */
export function registerTaskTools(server: McpServer): void {
  // Get a single task
  server.tool(
    'get_task',
    z.object({ id: z.string().min(1) }),
    async ({ id }): Promise<ToolResponse> => {
      try {
        const task = await client.getTask(id);
        if (!task) {
          return {
            content: [
              { type: 'text', text: `Task ${id} not found` },
            ],
          };
        }
        return {
          content: [
            { type: 'text', text: JSON.stringify(task, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to fetch task');
        return {
          content: [
            { type: 'text', text: `Error retrieving task: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // List tasks
  server.tool(
    'list_tasks',
    z.object({
      projectId: z.string().optional(),
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
    }),
    async (args): Promise<ToolResponse> => {
      try {
        const tasks = await client.listTasks(args);
        return {
          content: [
            { type: 'text', text: JSON.stringify(tasks, null, 2) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to list tasks');
        return {
          content: [
            { type: 'text', text: `Error listing tasks: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // Create a task
  server.tool(
    'create_task',
    z.object({
      task: z.object({
        id: z.string().optional(),
        projectId: z.string().optional(),
        name: z.string().min(1),
        description: z.string().optional(),
        status: z.string().optional(),
        assignee: z.string().optional(),
        dueDate: z.string().optional(),
      }),
    }),
    async ({ task: t }): Promise<ToolResponse> => {
      try {
        const newTask: Task = { id: t.id || Date.now().toString(), ...t };
        await client.createTask(newTask);
        return {
          content: [
            { type: 'text', text: `Task ${newTask.name} created successfully` },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to create task');
        return {
          content: [
            { type: 'text', text: `Error creating task: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // Update a task
  server.tool(
    'update_task',
    z.object({
      task: z.object({
        id: z.string().min(1),
        projectId: z.string().optional(),
        name: z.string().optional(),
        description: z.string().optional(),
        status: z.string().optional(),
        assignee: z.string().optional(),
        dueDate: z.string().optional(),
      }),
    }),
    async ({ task: t }): Promise<ToolResponse> => {
      try {
        await client.updateTask(t as Task);
        return {
          content: [
            { type: 'text', text: `Task ${t.id} updated successfully` },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to update task');
        return {
          content: [
            { type: 'text', text: `Error updating task: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );
}