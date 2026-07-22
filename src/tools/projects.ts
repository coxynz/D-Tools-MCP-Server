import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import z from 'zod';
import client, { describePublishResult } from '../lib/dtools-client.js';
import logger from '../logger.js';
import { formatApiError } from '../lib/errors.js';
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
    'Retrieve a D-Tools SI project or change order by its unique ID. Returns the full project record including all line items.',
    { id: z.string().min(1), coNumber: z.string().optional() },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id, coNumber }) => {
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
    'List D-Tools SI projects with optional pagination and filtering by search text, archived, imported, or deleted status.',
    {
      pageNumber: z.coerce.number().int().positive().optional(),
      pageSize: z.coerce.number().int().positive().optional(),
      includeImported: z.boolean().optional(),
      includeArchived: z.boolean().optional(),
      includeDeleted: z.boolean().optional(),
      searchText: z.string().optional(),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async (args) => {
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
    'Create a new project in D-Tools SI. Requires a project name; optionally accepts a client name (D-Tools resolves or creates the client by that name -- no separate client record needed), description, and status. Line items (BOM) are NOT set here -- publish them with add_project_items after the project exists.',
    {
      project: z.object({
        id: z.string().optional(),
        number: z.string().optional(),
        name: z.string().min(1),
        description: z.string().optional(),
        client: z.string().optional(),
        status: z.string().optional(),
      }),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ project }) => {
      try {
        const newProject: Project = { ...project } as Project;
        const result = await client.createProject(newProject);
        return {
          content: [
            {
              type: 'text',
              text: describePublishResult('Project', newProject.name, result),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to create project');
        return {
          content: [
            { type: 'text', text: `Error creating project: ${formatApiError(err)}` },
          ],
        };
      }
    }
  );

  // Update an existing project
  server.tool(
    'update_project',
    'Update an existing D-Tools SI project by ID. Accepts any combination of name, description, client, and status; unspecified fields (and the project BOM and locations) are preserved. To change the BOM, use add_project_items.',
    {
      project: z.object({
        id: z.string().min(1),
        number: z.string().optional(),
        name: z.string().optional(),
        description: z.string().optional(),
        client: z.string().optional(),
        status: z.string().optional(),
      }),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ project }) => {
      try {
        const result = await client.updateProject(project as Project);
        return {
          content: [
            {
              type: 'text',
              text: describePublishResult('Project', project.id, result, 'updated'),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to update project');
        return {
          content: [
            { type: 'text', text: `Error updating project: ${formatApiError(err)}` },
          ],
        };
      }
    }
  );

  // Add line items (BOM) to an existing project
  server.tool(
    'add_project_items',
    'Add line items (BOM) to an existing D-Tools SI project. Add-only. Each item needs a catalog componentId (the product Id from search_products / get_catalog, NOT the catalog container id) and a locationId (a project Location Id from get_project, e.g. "2"). quantity defaults to 1, typeId to 1 (Product). Item imports often travel a slower sync pass and report as "still pending" -- that is a successful queue, not a failure.',
    {
      projectId: z.string().min(1),
      items: z
        .array(
          z.object({
            componentId: z.string().min(1),
            quantity: z.number().optional(),
            locationId: z.string().optional(),
            description: z.string().optional(),
            typeId: z.number().optional(),
          })
        )
        .min(1),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ projectId, items }) => {
      try {
        const result = await client.addProjectItems(projectId, items);
        return {
          content: [
            {
              type: 'text',
              text: describePublishResult(
                `${items.length} item(s) to project`,
                projectId,
                result,
                'updated'
              ),
            },
          ],
        };
      } catch (err: any) {
        logger.error({ err }, 'Failed to add project items');
        return {
          content: [
            { type: 'text', text: `Error adding project items: ${formatApiError(err)}` },
          ],
        };
      }
    }
  );

  // Archive or unarchive a project
  server.tool(
    'archive_project',
    'Archive or unarchive one or more D-Tools SI projects by their IDs. Set archive to false to restore previously archived projects.',
    {
      ids: z.array(z.string().min(1)),
      archive: z.boolean().default(true),
    },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ ids, archive }) => {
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
    'Analyse the financial profitability of a D-Tools SI project. Returns total cost, revenue, profit, and gross margin calculated from all line items.',
    { id: z.string().min(1) },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id }) => {
      try {
        const project = await client.getProjectNormalized(id);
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
            const cost = (item.unitCost ?? item.cost ?? 0) * qty;
            const revenue = (item.unitPrice ?? item.price ?? 0) * qty;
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
    'Return a grouped equipment summary for a D-Tools SI project, aggregating quantities and costs by category (falls back to product ID when no category is set).',
    { id: z.string().min(1) },
    // @ts-ignore -- SDK v1.27 + TypeScript 5.9 overload resolution; runtime is correct
    async ({ id }) => {
      try {
        const project = await client.getProjectNormalized(id);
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
          const key = item.category || item.componentId || item.productId;
          const qty = item.quantity ?? 1;
          const cost = (item.unitCost ?? item.cost ?? 0) * qty;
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