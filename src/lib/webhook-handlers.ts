import logger from '../logger.js';
import { EventHandler } from './webhook-server.js';

/**
 * Webhook event handlers for D-Tools System Integrator events.
 * These handlers process asynchronous notifications sent by SI when
 * certain actions occur (e.g., project published, client updated).
 */

/**
 * Handle project-related webhook events
 */
export const handleProjectEvent: EventHandler = async (payload) => {
  const { event, projectId, data } = payload as any;
  logger.info({ event, projectId }, 'Received project webhook event');

  switch (event) {
    case 'project.created':
      logger.info({ projectId, name: data?.name }, 'New project created in SI');
      break;
    case 'project.updated':
      logger.info({ projectId, changes: data?.changes }, 'Project updated in SI');
      break;
    case 'project.archived':
      logger.info({ projectId }, 'Project archived in SI');
      break;
    default:
      logger.warn({ event }, 'Unknown project webhook event type');
  }
};

/**
 * Handle client-related webhook events
 */
export const handleClientEvent: EventHandler = async (payload) => {
  const { event, clientId, data } = payload as any;
  logger.info({ event, clientId }, 'Received client webhook event');

  switch (event) {
    case 'client.created':
      logger.info({ clientId, name: data?.name }, 'New client created in SI');
      break;
    case 'client.updated':
      logger.info({ clientId }, 'Client updated in SI');
      break;
    default:
      logger.warn({ event }, 'Unknown client webhook event type');
  }
};

/**
 * Handle catalog/product-related webhook events
 */
export const handleCatalogEvent: EventHandler = async (payload) => {
  const { event, catalogId, data } = payload as any;
  logger.info({ event, catalogId }, 'Received catalog webhook event');

  switch (event) {
    case 'catalog.updated':
      logger.info({ catalogId, products: data?.products?.length }, 'Catalog updated in SI');
      break;
    case 'product.added':
      logger.info({ catalogId, productId: data?.productId }, 'New product added to catalog');
      break;
    default:
      logger.warn({ event }, 'Unknown catalog webhook event type');
  }
};

/**
 * Handle task-related webhook events
 */
export const handleTaskEvent: EventHandler = async (payload) => {
  const { event, taskId, projectId, data } = payload as any;
  logger.info({ event, taskId, projectId }, 'Received task webhook event');

  switch (event) {
    case 'task.created':
      logger.info({ taskId, projectId, name: data?.name }, 'New task created in SI');
      break;
    case 'task.completed':
      logger.info({ taskId, projectId }, 'Task completed in SI');
      break;
    case 'task.assigned':
      logger.info({ taskId, projectId, assignee: data?.assignee }, 'Task assigned in SI');
      break;
    default:
      logger.warn({ event }, 'Unknown task webhook event type');
  }
};

/**
 * Handle service order-related webhook events
 */
export const handleServiceOrderEvent: EventHandler = async (payload) => {
  const { event, orderId, projectId, data } = payload as any;
  logger.info({ event, orderId, projectId }, 'Received service order webhook event');

  switch (event) {
    case 'serviceOrder.created':
      logger.info({ orderId, projectId }, 'New service order created in SI');
      break;
    case 'serviceOrder.statusChanged':
      logger.info({ orderId, projectId, status: data?.status }, 'Service order status changed');
      break;
    default:
      logger.warn({ event }, 'Unknown service order webhook event type');
  }
};

/**
 * Handle purchase order-related webhook events
 */
export const handlePurchaseOrderEvent: EventHandler = async (payload) => {
  const { event, orderId, data } = payload as any;
  logger.info({ event, orderId }, 'Received purchase order webhook event');

  switch (event) {
    case 'purchaseOrder.created':
      logger.info({ orderId, vendorId: data?.vendorId }, 'New purchase order created in SI');
      break;
    case 'purchaseOrder.approved':
      logger.info({ orderId }, 'Purchase order approved in SI');
      break;
    default:
      logger.warn({ event }, 'Unknown purchase order webhook event type');
  }
};

/**
 * Default handler for unhandled or unknown events
 */
export const handleUnknownEvent: EventHandler = async (payload) => {
  const { event } = payload as any;
  logger.warn({ event, payload }, 'Received unhandled webhook event');
};

/**
 * Get all webhook event handlers mapped by event type
 */
export function getWebhookHandlers(): Record<string, EventHandler> {
  return {
    // Project events
    'project.created': handleProjectEvent,
    'project.updated': handleProjectEvent,
    'project.archived': handleProjectEvent,
    'project.unarchived': handleProjectEvent,

    // Client events
    'client.created': handleClientEvent,
    'client.updated': handleClientEvent,

    // Catalog events
    'catalog.updated': handleCatalogEvent,
    'product.added': handleCatalogEvent,

    // Task events
    'task.created': handleTaskEvent,
    'task.completed': handleTaskEvent,
    'task.assigned': handleTaskEvent,

    // Service order events
    'serviceOrder.created': handleServiceOrderEvent,
    'serviceOrder.statusChanged': handleServiceOrderEvent,

    // Purchase order events
    'purchaseOrder.created': handlePurchaseOrderEvent,
    'purchaseOrder.approved': handlePurchaseOrderEvent,
  };
}
