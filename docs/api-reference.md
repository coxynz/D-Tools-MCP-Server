---
layout: default
title: API Reference
nav_order: 6
description: "API reference for PAVS D-Tools MCP server"
permalink: /api-reference
---

# API Reference
{: .no_toc }

Complete API reference for the D-Tools System Integrator integration.
{: .fs-6 .fw-300 }

## Table of Contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## D-Tools SI API Overview

The PAVS D-Tools MCP server wraps the official [D-Tools System Integrator API](https://api.d-tools.com), providing a standardized MCP interface.

### Base URL

```
https://api.d-tools.com
```

### Authentication

All API calls require the `X-DTSI-ApiKey` header:

```
X-DTSI-ApiKey: your-api-key-here
```

### Protocol

The SI API uses a **queue-based publish/subscribe model**:

| Pattern | Endpoint Prefix | Purpose |
|:--------|:----------------|:--------|
| **Subscribe** | `/SI/Subscribe/*` | Read/retrieve data |
| **Publish** | `/SI/Publish/*` | Create/update data |

---

## Endpoints

### Projects

#### Subscribe - Get Project
```
GET /SI/Subscribe/Projects
```

Retrieve a project or list of projects.

**Query Parameters:**

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `id` | string | Project ID (for single project) |
| `coNumber` | string | Change order number |
| `pageNumber` | number | Page number |
| `pageSize` | number | Items per page |
| `searchText` | string | Search filter |
| `includeArchived` | boolean | Include archived |
| `includeDeleted` | boolean | Include deleted |

**Response:**
```json
{
  "id": "proj-001",
  "name": "Conference Room AV Upgrade",
  "number": "2024-001",
  "description": "Complete AV system",
  "clientId": "client-001",
  "status": "In Progress",
  "items": [
    {
      "id": "item-001",
      "productId": "disp-001",
      "name": "65\" Professional Display",
      "quantity": 2,
      "cost": 2500.00,
      "price": 3500.00,
      "category": "Displays"
    }
  ],
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-20T14:30:00Z"
}
```

#### Publish - Create Project
```
POST /SI/Publish/Projects
```

Create new projects.

**Request Body:**
```json
{
  "projects": [
    {
      "id": "proj-002",
      "name": "Boardroom Installation",
      "clientId": "client-001",
      "items": []
    }
  ]
}
```

#### Publish - Update Project
```
POST /SI/Publish/Projects/Update
```

Update existing projects.

**Request Body:**
```json
{
  "projects": [
    {
      "id": "proj-001",
      "name": "Updated Name",
      "status": "Completed"
    }
  ]
}
```

#### Publish - Archive Projects
```
POST /SI/Publish/Projects/ArchiveProjects
```

Archive one or more projects.

**Request Body:**
```json
{
  "projectIds": ["proj-001", "proj-002"]
}
```

#### Publish - Unarchive Projects
```
POST /SI/Publish/Projects/UnarchiveProjects
```

Unarchive previously archived projects.

---

### Clients

#### Subscribe - List Clients
```
GET /SI/Subscribe/Clients
```

List all clients with optional filters.

**Query Parameters:**

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `pageNumber` | number | Page number |
| `pageSize` | number | Items per page |
| `searchText` | string | Search filter |
| `includeImported` | boolean | Include imported |
| `includeDeleted` | boolean | Include deleted |

**Response:**
```json
[
  {
    "id": "client-001",
    "name": "Acme Corporation",
    "email": "contact@acme.com",
    "phone": "+1 555-0100",
    "company": "Acme Corp",
    "address": "123 Main St"
  }
]
```

#### Subscribe - Get Client
```
POST /SI/Subscribe/Clients/ClientList
```

Retrieve specific clients by ID.

**Request Body:**
```json
{
  "clientIds": ["client-001"]
}
```

#### Publish - Create Client
```
POST /SI/Publish/Clients
```

Create new clients.

**Request Body:**
```json
{
  "clients": [
    {
      "id": "client-002",
      "name": "TechStart Inc",
      "email": "info@techstart.com"
    }
  ]
}
```

#### Publish - Update Client
```
POST /SI/Publish/Clients/Update
```

Update existing clients.

---

### Catalogs

#### Subscribe - Get Catalog
```
GET /SI/Subscribe/ProductCatalogs
```

Retrieve product catalogs.

**Query Parameters:**

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `id` | string | Catalog ID |
| `searchText` | string | Search keyword |
| `pageNumber` | number | Page number |
| `pageSize` | number | Items per page |

**Response:**
```json
{
  "id": "cat-001",
  "name": "Professional 4K Display 65\"",
  "manufacturer": "DisplayCorp",
  "model": "PRO-65-4K",
  "category": "Displays",
  "description": "Professional 4K UHD display",
  "specifications": {
    "size": "65 inches",
    "resolution": "3840x2160",
    "inputs": ["HDMI", "DisplayPort"]
  },
  "msrp": 3500.00,
  "cost": 2500.00
}
```

---

### Tasks

#### Subscribe - Get Task
```
GET /SI/Subscribe/Tasks
```

Retrieve tasks.

**Query Parameters:**

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `id` | string | Task ID |
| `projectId` | string | Filter by project |
| `pageNumber` | number | Page number |
| `pageSize` | number | Items per page |

#### Publish - Create Task
```
POST /SI/Publish/Task
```

Create new tasks.

**Request Body:**
```json
{
  "tasks": [
    {
      "id": "task-001",
      "projectId": "proj-001",
      "name": "Install displays",
      "status": "Pending",
      "dueDate": "2024-02-01"
    }
  ]
}
```

#### Publish - Update Task
```
POST /SI/Publish/UpdateTask
```

Update existing tasks.

---

### Service Orders

#### Subscribe - Get Service Order
```
GET /SI/Subscribe/ServiceOrders
```

Retrieve service orders.

**Query Parameters:**

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `id` | string | Service order ID |
| `clients` | string[] | Filter by client IDs |
| `progresses` | string[] | Filter by progress |
| `pageNumber` | number | Page number |
| `pageSize` | number | Items per page |

**Response:**
```json
{
  "id": "so-001",
  "projectId": "proj-001",
  "clientId": "client-001",
  "name": "Annual Maintenance",
  "description": "Scheduled maintenance",
  "status": "Open",
  "dueDate": "2024-03-15",
  "items": [
    {
      "description": "System inspection",
      "quantity": 1,
      "unitPrice": 250.00
    }
  ]
}
```

#### Publish - Create Service Order
```
POST /SI/Publish/ServiceOrder
```

Create new service orders.

---

### Purchase Orders

#### Subscribe - Get Purchase Order
```
GET /SI/Subscribe/PurchaseOrders
```

Retrieve purchase orders.

**Query Parameters:**

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `id` | string | Purchase order ID |
| `vendors` | string[] | Filter by vendors |
| `statuses` | string[] | Filter by status |
| `pageNumber` | number | Page number |
| `pageSize` | number | Items per page |

#### Publish - Create Purchase Order
```
POST /SI/Publish/PurchaseOrder
```

Create new purchase orders.

---

## Data Types

### Project

```typescript
interface Project {
  id: string;
  number?: string;
  name: string;
  description?: string;
  clientId?: string;
  status?: string;
  archived?: boolean;
  items?: ProjectItem[];
  createdAt?: string;
  updatedAt?: string;
}
```

### ProjectItem

```typescript
interface ProjectItem {
  id?: string;
  productId: string;
  name?: string;
  description?: string;
  quantity?: number;
  cost?: number;
  price?: number;
  category?: string;
}
```

### Client

```typescript
interface Client {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: string;
}
```

### Catalog

```typescript
interface Catalog {
  id: string;
  name: string;
  manufacturer?: string;
  model?: string;
  category?: string;
  description?: string;
  specifications?: Record<string, unknown>;
  msrp?: number;
  cost?: number;
}
```

### Task

```typescript
interface Task {
  id: string;
  projectId?: string;
  name: string;
  description?: string;
  status?: string;
  assignee?: string;
  dueDate?: string;
}
```

### ServiceOrder

```typescript
interface ServiceOrder {
  id: string;
  projectId?: string;
  clientId?: string;
  name: string;
  description?: string;
  status?: string;
  dueDate?: string;
  items?: ServiceOrderItem[];
}

interface ServiceOrderItem {
  description?: string;
  quantity?: number;
  unitPrice?: number;
}
```

### PurchaseOrder

```typescript
interface PurchaseOrder {
  id: string;
  projectId?: string;
  vendor?: string;
  status?: string;
  items?: PurchaseOrderItem[];
}

interface PurchaseOrderItem {
  productId?: string;
  description?: string;
  quantity?: number;
  unitCost?: number;
}
```

---

## Error Responses

### HTTP Status Codes

| Status | Description | Scenario |
|:-------|:------------|:---------|
| `200` | OK | Successful request |
| `400` | Bad Request | Invalid parameters |
| `401` | Unauthorized | Missing/invalid API key |
| `404` | Not Found | Resource doesn't exist |
| `429` | Too Many Requests | Rate limit exceeded |
| `500` | Internal Server Error | Server error |

### Error Response Format

```json
{
  "error": {
    "code": "INVALID_PARAMETER",
    "message": "The 'id' parameter is required",
    "details": {}
  }
}
```

---

## Rate Limiting

The D-Tools SI API implements rate limiting:

- **Default limit:** 100 requests per minute
- **Burst limit:** 10 concurrent requests
- **Retry-After:** Provided in 429 responses

The MCP server implements client-side rate limiting and automatic retry with exponential backoff.

---

## Webhooks

### Receiving Webhooks

Configure webhooks in D-Tools SI to send events to:

```
POST http://your-server:3000/webhook
```

### Webhook Payload

```json
{
  "event": "project.created",
  "timestamp": "2024-01-15T10:00:00Z",
  "projectId": "proj-001",
  "data": {
    "id": "proj-001",
    "name": "New Project"
  }
}
```

### Event Types

| Event | Description |
|:------|:------------|
| `project.created` | New project created |
| `project.updated` | Project modified |
| `project.archived` | Project archived |
| `client.created` | New client created |
| `client.updated` | Client modified |
| `task.created` | New task created |
| `task.updated` | Task modified |

### Signature Verification

When `WEBHOOK_SECRET` is configured, verify the signature:

```
X-Signature: sha256=<hmac-sha256-signature>
```

---

## SDK Reference

### DToolsClient Class

```typescript
class DToolsClient {
  // Projects
  getProject(id: string, coNumber?: string): Promise<Project>;
  listProjects(options?: PaginationOptions): Promise<Project[]>;
  createProject(project: Project): Promise<void>;
  updateProject(project: Project): Promise<void>;
  archiveProjects(ids: string[], archive?: boolean): Promise<void>;

  // Clients
  getClient(id: string): Promise<Client | undefined>;
  listClients(options?: PaginationOptions): Promise<Client[]>;
  createClient(client: Client): Promise<void>;
  updateClient(client: Client): Promise<void>;

  // Catalogs
  getCatalog(id: string): Promise<Catalog | undefined>;
  searchProducts(options?: PaginationOptions): Promise<Catalog[]>;
  listCatalogs(options?: PaginationOptions): Promise<Catalog[]>;

  // Tasks
  getTask(id: string): Promise<Task | undefined>;
  listTasks(options?: PaginationOptions): Promise<Task[]>;
  createTask(task: Task): Promise<void>;
  updateTask(task: Task): Promise<void>;

  // Service Orders
  getServiceOrder(id: string): Promise<ServiceOrder | undefined>;
  listServiceOrders(options?: PaginationOptions): Promise<ServiceOrder[]>;
  createServiceOrder(order: ServiceOrder): Promise<void>;

  // Purchase Orders
  getPurchaseOrder(id: string): Promise<PurchaseOrder | undefined>;
  listPurchaseOrders(options?: PaginationOptions): Promise<PurchaseOrder[]>;
}
```

---

## Related Documentation

- [Installation Guide](installation)
- [Configuration Reference](configuration)
- [Tool Reference](tools)
- [Testing Guide](testing)
