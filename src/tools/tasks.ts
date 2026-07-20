import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client, { describePublishResult } from '../lib/dtools-client.js';
import logger from '../logger.js';
import { formatApiError } from '../lib/errors.js';
import { Task } from '../types/dtools.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register task-related tools with the MCP server.
 *
 * These tools manage work items (tasks) assigned to projects in D-Tools SI.
 * Tasks can be created, updated, retrieved, and listed with various filters.
 *
 * Available tools:
 * - `get_task`: Retrieve a single task by ID
 * - `list_tasks`: List tasks with optional filters (project, status, assignee)
 * - `create_task`: Create a new task for a project
 * - `update_task`: Update task details or status
 *
 * @param server - The MCP server instance to register tools with
 */
export function registerTaskTools(server: McpServer): void {
  // Get a single task
  server.tool(
    'get_task',
    'Retrieve a D-Tools SI task by its unique ID.',
    { id: z.string().min(1) },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id }) => {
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
    'List D-Tools SI tasks with optional filters for project association, search text, pagination, and deleted or imported status.',
    {
      projectId: z.string().optional(),
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async (args) => {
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
    'Create a new task in D-Tools SI. Requires a name; optionally accepts project, description, status, assignee, and due date.',
    {
      task: z.object({
        id: z.string().optional(),
        projectId: z.string().min(1).describe('Required — the target project must already exist in SI, or the publish 400s.'),
        name: z.string().min(1),
        description: z.string().optional(),
        status: z.string().optional(),
        assignee: z.string().optional(),
        dueDate: z.string().optional(),
      }),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ task: t }) => {
      try {
        const newTask: Task = { ...t } as Task;
        const result = await client.createTask(newTask);
        return {
          content: [
            { type: 'text', text: describePublishResult('Task', newTask.name, result) },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to create task');
        return {
          content: [
            { type: 'text', text: `Error creating task: ${formatApiError(err)}` },
          ],
        };
      }
    }
  );

  // Update a task
  server.tool(
    'update_task',
    'Update an existing D-Tools SI task by ID. Accepts any combination of project, name, description, status, assignee, and due date.',
    {
      task: z.object({
        id: z.string().min(1),
        projectId: z.string().optional(),
        name: z.string().optional(),
        description: z.string().optional(),
        status: z.string().optional(),
        assignee: z.string().optional(),
        dueDate: z.string().optional(),
      }),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ task: t }) => {
      try {
        const result = await client.updateTask(t as Task);
        return {
          content: [
            { type: 'text', text: describePublishResult('Task', t.id, result, 'updated') },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to update task');
        return {
          content: [
            { type: 'text', text: `Error updating task: ${formatApiError(err)}` },
          ],
        };
      }
    }
  );
}