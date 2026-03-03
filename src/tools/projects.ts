import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client from '../lib/dtools-client.js';
import logger from '../logger.js';
import { Project, ProjectItem } from '../types/dtools.js';
import { ToolResponse } from '../types/mcp.js';

/**
 * Register all project-related tools with the provided MCP server.
 *
 * These tools expose comprehensive workflows for project management within
 * D-Tools System Integrator, including:
 * - Project CRUD operations (create, read, update, archive)
 * - Project analytics (profitability analysis, equipment summaries)
 * - Pagination and filtering support for large project lists
 *
 * @param server - The MCP server instance to register tools with
 *
 * @example
 * ```typescript
 * const server = new McpServer({ name: 'my-server', version: '1.0.0' });
 * registerProjectTools(server);
 * ```
 */
export function registerProjectTools(server: McpServer): void {
  // Retrieve a single project or change order
  server.tool(
    'get_project',
    z.object({ id: z.string().min(1), coNumber: z.string().optional() }),
    async ({ id, coNumber }): Promise<ToolResponse> => {
      try {
        const project = await client.getProject(id, coNumber);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(project, null, 2),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to fetch project');
        return {
          content: [
            {
              type: 'text',
              text: `Error retrieving project: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // List projects with optional filters and pagination
  server.tool(
    'list_projects',
    z.object({
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeArchived: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
    }),
    async (args): Promise<ToolResponse> => {
      try {
        const projects = await client.listProjects(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(projects, null, 2),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to list projects');
        return {
          content: [
            {
              type: 'text',
              text: `Error listing projects: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // Create a new project
  server.tool(
    'create_project',
    z.object({
      project: z.object({
        id: z.string().optional(),
        number: z.string().optional(),
        name: z.string().min(1),
        description: z.string().optional(),
        clientId: z.string().optional(),
        status: z.string().optional(),
        items: z.array(
          z.object({
            productId: z.string().min(1),
            quantity: z.number().optional(),
            cost: z.number().optional(),
            price: z.number().optional(),
            name: z.string().optional(),
            category: z.string().optional(),
          })
        ).optional(),
      }),
    }),
    async ({ project }): Promise<ToolResponse> => {
      try {
        // Generate an id if none provided (use current timestamp); SI can also generate one
        const newProject: Project = {
          id: project.id || Date.now().toString(),
          ...project,
        };
        await client.createProject(newProject);
        return {
          content: [
            {
              type: 'text',
              text: `Project ${newProject.name} created successfully`,
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to create project');
        return {
          content: [
            { type: 'text', text: `Error creating project: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // Update an existing project
  server.tool(
    'update_project',
    z.object({
      project: z.object({
        id: z.string().min(1),
        number: z.string().optional(),
        name: z.string().optional(),
        description: z.string().optional(),
        clientId: z.string().optional(),
        status: z.string().optional(),
        archived: z.boolean().optional(),
        items: z.array(
          z.object({
            id: z.string().optional(),
            productId: z.string().min(1),
            quantity: z.number().optional(),
            cost: z.number().optional(),
            price: z.number().optional(),
            name: z.string().optional(),
            category: z.string().optional(),
          })
        ).optional(),
      }),
    }),
    async ({ project }): Promise<ToolResponse> => {
      try {
        await client.updateProject(project as Project);
        return {
          content: [
            {
              type: 'text',
              text: `Project ${project.id} updated successfully`,
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to update project');
        return {
          content: [
            { type: 'text', text: `Error updating project: ${err.message || String(err)}` },
          ],
        };
      }
    }
  );

  // Archive or unarchive a project
  server.tool(
    'archive_project',
    z.object({
      ids: z.array(z.string().min(1)),
      archive: z.boolean().default(true),
    }),
    async ({ ids, archive }): Promise<ToolResponse> => {
      try {
        await client.archiveProjects(ids, archive);
        const action = archive ? 'archived' : 'unarchived';
        return {
          content: [
            {
              type: 'text',
              text: `Projects ${ids.join(', ')} ${action} successfully`,
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to archive/unarchive projects');
        return {
          content: [
            {
              type: 'text',
              text: `Error archiving projects: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // Analyze project profitability
  server.tool(
    'analyze_project_profitability',
    z.object({ id: z.string().min(1) }),
    async ({ id }): Promise<ToolResponse> => {
      try {
        const project = await client.getProject(id);
        if (!project || !project.items) {
          return {
            content: [
              {
                type: 'text',
                text: `Project ${id} has no items to analyse`,
              },
            ],
          };
        }
        const totals = project.items.reduce(
          (acc, item) => {
            const qty = item.quantity ?? 1;
            const cost = (item.cost ?? 0) * qty;
            const revenue = (item.price ?? 0) * qty;
            acc.totalCost += cost;
            acc.totalRevenue += revenue;
            acc.totalProfit += revenue - cost;
            return acc;
          },
          { totalCost: 0, totalRevenue: 0, totalProfit: 0 }
        );
        const margin = totals.totalRevenue === 0 ? 0 : totals.totalProfit / totals.totalRevenue;
        const summary = {
          projectId: id,
          totalCost: totals.totalCost,
          totalRevenue: totals.totalRevenue,
          totalProfit: totals.totalProfit,
          grossMargin: margin,
        };
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(summary, null, 2),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to analyse project profitability');
        return {
          content: [
            {
              type: 'text',
              text: `Error analysing project: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );

  // Get equipment summary for a project
  server.tool(
    'get_equipment_summary',
    z.object({ id: z.string().min(1) }),
    async ({ id }): Promise<ToolResponse> => {
      try {
        const project = await client.getProject(id);
        if (!project || !project.items) {
          return {
            content: [
              {
                type: 'text',
                text: `Project ${id} has no equipment items`,
              },
            ],
          };
        }
        // Group by category or productId if no category
        const summary: Record<string, { quantity: number; totalCost: number }> = {};
        project.items.forEach((item: ProjectItem) => {
          const key = item.category || item.productId;
          const qty = item.quantity ?? 1;
          const cost = (item.cost ?? 0) * qty;
          if (!summary[key]) {
            summary[key] = { quantity: 0, totalCost: 0 };
          }
          summary[key].quantity += qty;
          summary[key].totalCost += cost;
        });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(summary, null, 2),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to produce equipment summary');
        return {
          content: [
            {
              type: 'text',
              text: `Error getting equipment summary: ${err.message || String(err)}`,
            },
          ],
        };
      }
    }
  );
}