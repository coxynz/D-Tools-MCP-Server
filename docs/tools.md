---
layout: default
title: Tools
nav_order: 2
description: "Complete reference for all 25 MCP tools in the D-Tools MCP server"
permalink: /tools
---

# Tool Reference
{: .no_toc }

This page documents all **25 tools** available in the D-Tools MCP server, organized by category.
{: .fs-6 .fw-300 }

## Table of Contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Projects (7 tools)

Tools for managing AV integration projects in D-Tools SI.

### `get_project`

Fetch a project or change order by ID.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Project ID |
| `coNumber` | string | No | Change order number (optional) |

**Example:**
```json
{
  "name": "get_project",
  "arguments": { 
    "id": "proj-001",
    "coNumber": "CO-001"
  }
}
```

---

### `list_projects`

List projects with optional filters and pagination.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `pageNumber` | number | No | Page number (default: 1) |
| `pageSize` | number | No | Items per page (default: 50) |
| `includeImported` | boolean | No | Include imported projects |
| `includeArchived` | boolean | No | Include archived projects |
| `includeDeleted` | boolean | No | Include deleted projects |
| `searchText` | string | No | Search filter text |

**Example:**
```json
{
  "name": "list_projects",
  "arguments": { 
    "pageNumber": 1,
    "pageSize": 10,
    "searchText": "conference"
  }
}
```

---

### `create_project`

Publish a new project to SI.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `project.id` | string | No | Project ID (auto-generated if not provided) |
| `project.number` | string | No | Project number |
| `project.name` | string | Yes | Project name |
| `project.description` | string | No | Project description |
| `project.clientId` | string | No | Associated client ID |
| `project.status` | string | No | Project status |
| `project.items` | array | No | Array of project items |
| `project.items[].productId` | string | Yes | Product ID |
| `project.items[].quantity` | number | No | Quantity (default: 1) |
| `project.items[].cost` | number | No | Unit cost |
| `project.items[].price` | number | No | Unit price |
| `project.items[].name` | string | No | Item name |
| `project.items[].category` | string | No | Item category |

**Example:**
```json
{
  "name": "create_project",
  "arguments": {
    "project": {
      "name": "Conference Room AV Upgrade",
      "description": "Complete AV system upgrade",
      "clientId": "client-001",
      "status": "In Progress",
      "items": [
        {
          "productId": "display-001",
          "quantity": 2,
          "cost": 2500,
          "price": 3500,
          "name": "65\" Professional Display",
          "category": "Displays"
        }
      ]
    }
  }
}
```

---

### `update_project`

Update an existing project.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `project.id` | string | Yes | Project ID to update |
| `project.number` | string | No | Project number |
| `project.name` | string | No | Project name |
| `project.description` | string | No | Project description |
| `project.clientId` | string | No | Associated client ID |
| `project.status` | string | No | Project status |
| `project.archived` | boolean | No | Archive status |
| `project.items` | array | No | Array of project items |

**Example:**
```json
{
  "name": "update_project",
  "arguments": {
    "project": {
      "id": "proj-001",
      "name": "Updated Project Name",
      "status": "Completed"
    }
  }
}
```

---

### `archive_project`

Archive or unarchive one or more projects.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `ids` | string[] | Yes | Array of project IDs |
| `archive` | boolean | No | true to archive, false to unarchive (default: true) |

**Example:**
```json
{
  "name": "archive_project",
  "arguments": { 
    "ids": ["proj-001", "proj-002"],
    "archive": true
  }
}
```

---

### `analyze_project_profitability`

Compute total cost, revenue, profit and margin for a project.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Project ID |

**Returns:**
```json
{
  "projectId": "proj-001",
  "totalCost": 5000,
  "totalRevenue": 7000,
  "totalProfit": 2000,
  "grossMargin": 0.2857
}
```

**Example:**
```json
{
  "name": "analyze_project_profitability",
  "arguments": { "id": "proj-001" }
}
```

---

### `get_equipment_summary`

Summarize equipment by category/product with quantities and costs.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Project ID |

**Returns:**
```json
{
  "Displays": {
    "quantity": 4,
    "totalCost": 10000
  },
  "Audio": {
    "quantity": 2,
    "totalCost": 3000
  }
}
```

**Example:**
```json
{
  "name": "get_equipment_summary",
  "arguments": { "id": "proj-001" }
}
```

---

## Clients (4 tools)

Tools for managing client records.

### `get_client`

Retrieve a client by ID.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Client ID |

**Example:**
```json
{
  "name": "get_client",
  "arguments": { "id": "client-001" }
}
```

---

### `list_clients`

List clients with pagination and search.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `pageNumber` | number | No | Page number |
| `pageSize` | number | No | Items per page |
| `includeImported` | boolean | No | Include imported clients |
| `includeDeleted` | boolean | No | Include deleted clients |
| `searchText` | string | No | Search filter |

**Example:**
```json
{
  "name": "list_clients",
  "arguments": { 
    "searchText": "acme",
    "pageSize": 20
  }
}
```

---

### `create_client`

Create a new client record.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `client.id` | string | No | Client ID (auto-generated if not provided) |
| `client.name` | string | Yes | Client name |
| `client.email` | string | No | Client email address |
| `client.phone` | string | No | Phone number |
| `client.company` | string | No | Company name |
| `client.address` | string | No | Physical address |

**Example:**
```json
{
  "name": "create_client",
  "arguments": {
    "client": {
      "name": "Acme Corporation",
      "email": "contact@acme.com",
      "phone": "+1 555-0100",
      "company": "Acme Corp",
      "address": "123 Main St, City, State 12345"
    }
  }
}
```

---

### `update_client`

Update existing client information.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `client.id` | string | Yes | Client ID to update |
| `client.name` | string | No | Client name |
| `client.email` | string | No | Email address |
| `client.phone` | string | No | Phone number |
| `client.company` | string | No | Company name |
| `client.address` | string | No | Physical address |

**Example:**
```json
{
  "name": "update_client",
  "arguments": {
    "client": {
      "id": "client-001",
      "phone": "+1 555-0200"
    }
  }
}
```

---

## Catalogs (3 tools)

Tools for accessing product catalogs.

### `get_catalog`

Fetch a catalog container by ID. Its `Products` array is returned **per-page** — page with `pageNumber`/`pageSize` and use the response `TotalProductsCount` to know when done. Requesting a large catalog unpaginated can exceed the transport limit.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Catalog ID |
| `pageNumber` | number | No | Page number (default 1) |
| `pageSize` | number | No | Products per page (default 100) |

**Example:**
```json
{
  "name": "get_catalog",
  "arguments": { "id": "cat-001", "pageNumber": 1, "pageSize": 100 }
}
```

---

### `search_products`

Search individual products/SKUs across **all** catalogs by keyword. Matches manufacturer, model, part number, category, description, name and tags. The SI API has no product-search endpoint, so this pages through every catalog container and filters client-side. Results are capped (default 5000); a truncated result is logged. To search catalog *containers* by name instead, use `list_catalogs`.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `searchText` | string | Yes | Search keyword |
| `pageSize` | number | No | Products fetched per catalog page (default 200) |
| `maxResults` | number | No | Max matches to return (default 5000) |

**Example:**
```json
{
  "name": "search_products",
  "arguments": { 
    "searchText": "4K display",
    "maxResults": 100
  }
}
```

---

### `list_catalogs`

List catalogs with pagination.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `pageNumber` | number | No | Page number |
| `pageSize` | number | No | Items per page |
| `searchText` | string | No | Search filter |

**Example:**
```json
{
  "name": "list_catalogs",
  "arguments": { 
    "pageNumber": 1,
    "pageSize": 25
  }
}
```

---

## Tasks (4 tools)

Tools for managing project tasks.

### `get_task`

Retrieve a task by ID.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Task ID |

**Example:**
```json
{
  "name": "get_task",
  "arguments": { "id": "task-001" }
}
```

---

### `list_tasks`

List tasks with optional filters.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `projectId` | string | No | Filter by project ID |
| `pageNumber` | number | No | Page number |
| `pageSize` | number | No | Items per page |
| `includeImported` | boolean | No | Include imported tasks |
| `includeDeleted` | boolean | No | Include deleted tasks |
| `searchText` | string | No | Search filter |

**Example:**
```json
{
  "name": "list_tasks",
  "arguments": { 
    "projectId": "proj-001",
    "status": "In Progress"
  }
}
```

---

### `create_task`

Create a new task for a project.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `task.id` | string | No | Task ID (auto-generated if not provided) |
| `task.projectId` | string | No | Associated project ID |
| `task.name` | string | Yes | Task name |
| `task.description` | string | No | Task description |
| `task.status` | string | No | Task status |
| `task.assignee` | string | No | Assigned user |
| `task.dueDate` | string | No | Due date (ISO format) |

**Example:**
```json
{
  "name": "create_task",
  "arguments": {
    "task": {
      "projectId": "proj-001",
      "name": "Install displays",
      "description": "Mount 65\" displays on conference room walls",
      "status": "Pending",
      "assignee": "technician@company.com",
      "dueDate": "2024-12-31"
    }
  }
}
```

---

### `update_task`

Update task details or status.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `task.id` | string | Yes | Task ID to update |
| `task.projectId` | string | No | Project ID |
| `task.name` | string | No | Task name |
| `task.description` | string | No | Task description |
| `task.status` | string | No | Task status |
| `task.assignee` | string | No | Assigned user |
| `task.dueDate` | string | No | Due date |

**Example:**
```json
{
  "name": "update_task",
  "arguments": {
    "task": {
      "id": "task-001",
      "status": "Completed"
    }
  }
}
```

---

## Service Orders (3 tools)

Tools for managing service orders.

### `get_service_order`

Retrieve a service order by ID.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Service order ID |

**Example:**
```json
{
  "name": "get_service_order",
  "arguments": { "id": "so-001" }
}
```

---

### `list_service_orders`

List service orders with filters.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `pageNumber` | number | No | Page number |
| `pageSize` | number | No | Items per page |
| `includeImported` | boolean | No | Include imported orders |
| `includeDeleted` | boolean | No | Include deleted orders |
| `searchText` | string | No | Search filter |
| `clients` | string[] | No | Filter by client IDs |
| `progresses` | string[] | No | Filter by progress statuses |

**Example:**
```json
{
  "name": "list_service_orders",
  "arguments": { 
    "clients": ["client-001"],
    "progresses": ["Open", "In Progress"]
  }
}
```

---

### `create_service_order`

Create a new service order.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `serviceOrder.id` | string | No | Service order ID (auto-generated) |
| `serviceOrder.projectId` | string | No | Associated project ID |
| `serviceOrder.clientId` | string | No | Associated client ID |
| `serviceOrder.name` | string | Yes | Service order name |
| `serviceOrder.description` | string | No | Description |
| `serviceOrder.status` | string | No | Status |
| `serviceOrder.dueDate` | string | No | Due date |
| `serviceOrder.items` | array | No | Line items |
| `serviceOrder.items[].description` | string | No | Item description |
| `serviceOrder.items[].quantity` | number | No | Quantity |
| `serviceOrder.items[].unitPrice` | number | No | Unit price |

**Example:**
```json
{
  "name": "create_service_order",
  "arguments": {
    "serviceOrder": {
      "projectId": "proj-001",
      "clientId": "client-001",
      "name": "Annual Maintenance",
      "description": "Scheduled maintenance visit",
      "status": "Open",
      "dueDate": "2024-12-15",
      "items": [
        {
          "description": "System inspection",
          "quantity": 1,
          "unitPrice": 250
        }
      ]
    }
  }
}
```

---

## Purchase Orders (2 tools)

Tools for managing purchase orders.

### `get_purchase_order`

Retrieve a purchase order by ID.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `id` | string | Yes | Purchase order ID |

**Example:**
```json
{
  "name": "get_purchase_order",
  "arguments": { "id": "po-001" }
}
```

---

### `list_purchase_orders`

List purchase orders with filters.

**Parameters:**

| Name | Type | Required | Description |
|:-----|:-----|:---------|:------------|
| `pageNumber` | number | No | Page number |
| `pageSize` | number | No | Items per page |
| `includeImported` | boolean | No | Include imported orders |
| `includeDeleted` | boolean | No | Include deleted orders |
| `searchText` | string | No | Search filter |
| `vendors` | string[] | No | Filter by vendor names |
| `statuses` | string[] | No | Filter by statuses |

**Example:**
```json
{
  "name": "list_purchase_orders",
  "arguments": { 
    "vendors": ["Vendor Corp"],
    "statuses": ["Open", "Partial"]
  }
}
```

---

## Health (2 tools)

Tools for monitoring server health and diagnostics.

### `health_check`

Comprehensive health status of the server and API connection.

**Parameters:** None (optional empty object)

**Returns:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "responseTimeMs": 150,
  "version": "1.0.0",
  "checks": {
    "config": { "status": "ok" },
    "api": { "status": "ok" },
    "webhooks": { 
      "status": "ok",
      "message": "5 event handlers registered"
    },
    "rateLimiter": {
      "status": "ok",
      "message": "95/100 requests remaining"
    }
  }
}
```

**Example:**
```json
{
  "name": "health_check",
  "arguments": {}
}
```

---

### `server_status`

Quick server status overview.

**Parameters:** None (optional empty object)

**Returns:**
```json
{
  "status": "running",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 3600,
  "memory": {
    "rss": 45670320,
    "heapTotal": 23456789,
    "heapUsed": 12345678
  },
  "nodeVersion": "v20.10.0"
}
```

**Example:**
```json
{
  "name": "server_status",
  "arguments": {}
}
```

---

## Common Parameters

Many tools share these common pagination and filtering parameters:

| Parameter | Type | Description |
|:----------|:-----|:------------|
| `pageNumber` | number | Page number for pagination (starts at 1) |
| `pageSize` | number | Number of items per page (typically 1-100) |
| `searchText` | string | Filter results by text search |
| `includeImported` | boolean | Include imported records |
| `includeDeleted` | boolean | Include soft-deleted records |
| `includeArchived` | boolean | Include archived records |

## Error Handling

All tools return consistent error responses:

```json
{
  "content": [
    {
      "type": "text",
      "text": "Error: <descriptive error message>"
    }
  ]
}
```

Common error scenarios:
- **404 Not Found**: Requested resource doesn't exist
- **401 Unauthorized**: Invalid or missing API key
- **400 Bad Request**: Invalid parameters (fails Zod validation)
- **429 Too Many Requests**: Rate limit exceeded
- **5xx Server Error**: D-Tools API or internal server error

## Rate Limiting

The server implements rate limiting to prevent abuse:
- Default limit: 100 requests per minute
- Health check tools have separate, more permissive limits
- Rate limit status is returned in `health_check` response
