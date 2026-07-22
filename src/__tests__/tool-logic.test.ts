/**
 * Tool-logic unit tests.
 *
 * Exercises the pure arithmetic and grouping logic embedded in
 * src/tools/projects.ts by driving a minimal McpServer with the dtools-client
 * fully stubbed.  No network calls, no env vars.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { registerProjectTools } from '../tools/projects.js';
import { normalizePascalKeys } from '../lib/dtools-client.js';

// ---------------------------------------------------------------------------
// Mock the dtools-client module — identical factory to mcp-protocol.test.ts.
// Each test file is isolated; the mock is re-applied per module.
// ---------------------------------------------------------------------------
// Spread the REAL module so genuine named exports (normalizePascalKeys,
// describePublishResult) stay available, then override the default client with
// a fully-stubbed object. The default export is a lazy Proxy, so importing the
// original does not touch env/config.
vi.mock('../lib/dtools-client.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/dtools-client.js')>();
  return {
    ...actual,
    default: {
      getProject:         vi.fn(),
      getProjectNormalized: vi.fn(),
      listProjects:       vi.fn(),
      createProject:      vi.fn(),
      updateProject:      vi.fn(),
      archiveProjects:    vi.fn(),
      getClient:          vi.fn(),
      listClients:        vi.fn(),
      createClient:       vi.fn(),
      updateClient:       vi.fn(),
      getCatalog:         vi.fn(),
      searchProducts:     vi.fn(),
      listCatalogs:       vi.fn(),
      getTask:            vi.fn(),
      listTasks:          vi.fn(),
      createTask:         vi.fn(),
      updateTask:         vi.fn(),
      getServiceOrder:    vi.fn(),
      listServiceOrders:  vi.fn(),
      createServiceOrder: vi.fn(),
      getPurchaseOrder:   vi.fn(),
      listPurchaseOrders: vi.fn(),
    },
    getClient: vi.fn(),
  };
});

import dtoolsClient from '../lib/dtools-client.js';
const mc = dtoolsClient as Record<string, ReturnType<typeof vi.fn>>;

// ---------------------------------------------------------------------------

let server: McpServer;
let mcpClient: Client;

beforeEach(async () => {
  for (const fn of Object.values(mc)) {
    fn.mockReset();
  }

  // getProjectNormalized delegates to the mocked getProject and runs it through
  // the REAL normalizer — so every test only has to stub getProject, and the
  // full PascalCase→camelCase path is genuinely exercised.
  mc.getProjectNormalized.mockImplementation(async (id: string) => {
    const raw = await mc.getProject(id);
    return (raw && typeof raw === 'object' ? normalizePascalKeys(raw) : raw) as never;
  });

  server = new McpServer({ name: 'test-logic', version: '1.0.0' });
  registerProjectTools(server);

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  mcpClient = new Client({ name: 'test-client', version: '1.0.0' });

  await Promise.all([
    server.connect(serverTransport),
    mcpClient.connect(clientTransport),
  ]);
});

afterEach(async () => {
  await mcpClient.close();
});

// Helper: call analyze_project_profitability. Mocks the raw getProject with the
// given SI-shaped items, then runs the REAL normalizePascalKeys through
// getProjectNormalized — so this exercises the full PascalCase→camelCase path.
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
async function callAnalyze(items: object[] | undefined) {
  mc.getProject.mockResolvedValueOnce({ id: 'p1', name: 'Test', ...(items !== undefined ? { items } : {}) });
  return mcpClient.callTool({ name: 'analyze_project_profitability', arguments: { id: 'p1' } });
}

// Helper: call get_equipment_summary (same arrangement as callAnalyze).
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
async function callSummary(items: object[] | undefined) {
  mc.getProject.mockResolvedValueOnce({ id: 'p1', name: 'Test', ...(items !== undefined ? { items } : {}) });
  return mcpClient.callTool({ name: 'get_equipment_summary', arguments: { id: 'p1' } });
}

// ---------------------------------------------------------------------------
// analyze_project_profitability — arithmetic logic
// ---------------------------------------------------------------------------

describe('analyze_project_profitability logic', () => {
  it('returns "no items" message when items property is absent', async () => {
    const result = await callAnalyze(undefined);
    expect((result.content[0] as any).text).toContain('no items');
  });

  it('defaults quantity to 1 when item.quantity is undefined', async () => {
    const result = await callAnalyze([
      { id: 'i1', productId: 'X', cost: 40, price: 60 },  // quantity omitted → 1
    ]);
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.totalCost).toBe(40);    // 40 × 1
    expect(data.totalRevenue).toBe(60); // 60 × 1
    expect(data.totalProfit).toBe(20);
  });

  it('defaults cost to 0 when item.cost is undefined', async () => {
    const result = await callAnalyze([
      { id: 'i1', productId: 'X', quantity: 2, price: 50 },  // cost omitted → 0
    ]);
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.totalCost).toBe(0);
    expect(data.totalRevenue).toBe(100);
    expect(data.totalProfit).toBe(100);
  });

  it('defaults price to 0 when item.price is undefined', async () => {
    const result = await callAnalyze([
      { id: 'i1', productId: 'X', quantity: 1, cost: 75 },  // price omitted → 0
    ]);
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.totalRevenue).toBe(0);
    expect(data.totalProfit).toBe(-75);
  });

  it('returns grossMargin of 0 when totalRevenue is 0 (no divide-by-zero)', async () => {
    const result = await callAnalyze([
      { id: 'i1', productId: 'X', quantity: 3, cost: 50, price: 0 },
    ]);
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.totalRevenue).toBe(0);
    expect(data.grossMargin).toBe(0);
  });

  it('grossMargin formula is profit/revenue — not profit/cost', async () => {
    // If margin were profit/cost it would be 1.0; profit/revenue gives 0.5
    const result = await callAnalyze([
      { id: 'i1', productId: 'X', quantity: 1, cost: 100, price: 200 },
    ]);
    const data = JSON.parse((result.content[0] as any).text);
    expect(data.grossMargin).toBeCloseTo(0.5, 8);  // 100/200
  });

  it('correctly handles two items with explicit values', async () => {
    const result = await callAnalyze([
      { id: 'i1', productId: 'SKU-A', cost: 100, price: 150, quantity: 2 },
      { id: 'i2', productId: 'SKU-B', cost: 50,  price: 80,  quantity: 1 },
    ]);
    expect(mc.getProject).toHaveBeenCalledWith('p1');
    const data = JSON.parse((result.content[0] as any).text);
    // i1: cost=200, revenue=300  |  i2: cost=50, revenue=80
    expect(data.totalCost).toBe(250);
    expect(data.totalRevenue).toBe(380);
    expect(data.totalProfit).toBe(130);
    expect(data.grossMargin).toBeCloseTo(130 / 380, 8);
  });

  it('produces arithmetically correct totals for a 10-item AV project (AUD prices)', async () => {
    // Representative AV integration line items. Expected values are computed
    // from the same fixture data so the test proves the formula, not a
    // hardcoded answer.
    const items = [
      { id: 'i01', productId: 'SONY-FW85',    quantity: 2, cost: 4200, price: 5500 },
      { id: 'i02', productId: 'BOSE-L1PRO',   quantity: 1, cost: 1800, price: 2400 },
      { id: 'i03', productId: 'EXTRON-DMP64',  quantity: 1, cost: 3200, price: 4100 },
      { id: 'i04', productId: 'CRESTRON-DM',  quantity: 3, cost:  950, price: 1300 },
      { id: 'i05', productId: 'BIAMP-TES320', quantity: 1, cost: 2100, price: 2750 },
      { id: 'i06', productId: 'PTZOPTICS-20X', quantity: 2, cost: 1450, price: 1950 },
      { id: 'i07', productId: 'SHURE-MXA920', quantity: 1, cost: 1800, price: 2350 },
      { id: 'i08', productId: 'QSC-NV32H',    quantity: 4, cost:  580, price:  750 },
      { id: 'i09', productId: 'ATLONA-HDR',   quantity: 2, cost:  420, price:  580 },
      { id: 'i10', productId: 'CABLE-KIT',    quantity: 1, cost: 1200, price: 1800 },
    ];

    const expectedCost    = items.reduce((s, i) => s + i.cost  * i.quantity, 0);
    const expectedRevenue = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const expectedProfit  = expectedRevenue - expectedCost;
    const expectedMargin  = expectedProfit / expectedRevenue;

    const result = await callAnalyze(items);
    expect(mc.getProject).toHaveBeenCalledWith('p1');
    const data = JSON.parse((result.content[0] as any).text);

    expect(data.totalCost).toBe(expectedCost);
    expect(data.totalRevenue).toBe(expectedRevenue);
    expect(data.totalProfit).toBe(expectedProfit);
    expect(data.grossMargin).toBeCloseTo(expectedMargin, 8);
  });
});

// ---------------------------------------------------------------------------
// get_equipment_summary — grouping and aggregation logic
// ---------------------------------------------------------------------------

describe('get_equipment_summary logic', () => {
  it('returns "no equipment items" when items property is absent', async () => {
    const result = await callSummary(undefined);
    expect((result.content[0] as any).text).toContain('no equipment items');
  });

  it('groups items sharing the same category into one entry', async () => {
    const result = await callSummary([
      { id: 'i1', productId: 'SKU-D1', category: 'Displays', quantity: 2, cost: 3000 },
      { id: 'i2', productId: 'SKU-D2', category: 'Displays', quantity: 1, cost: 2500 },
    ]);
    expect(mc.getProject).toHaveBeenCalledWith('p1');
    const data = JSON.parse((result.content[0] as any).text);

    expect(data['Displays'].quantity).toBe(3);        // 2 + 1
    expect(data['Displays'].totalCost).toBe(8500);    // 2*3000 + 1*2500
  });

  it('falls back to productId as the grouping key when category is absent', async () => {
    const result = await callSummary([
      { id: 'i1', productId: 'SKU-001', quantity: 2, cost: 100 },
    ]);
    const data = JSON.parse((result.content[0] as any).text);

    expect(data['SKU-001']).toBeDefined();
    expect(data['SKU-001'].quantity).toBe(2);
    expect(data['SKU-001'].totalCost).toBe(200);
  });

  it('defaults quantity to 1 when item.quantity is undefined', async () => {
    const result = await callSummary([
      { id: 'i1', productId: 'X', category: 'Audio', cost: 500 },
    ]);
    const data = JSON.parse((result.content[0] as any).text);

    expect(data['Audio'].quantity).toBe(1);
    expect(data['Audio'].totalCost).toBe(500);
  });

  it('defaults cost to 0 when item.cost is undefined', async () => {
    const result = await callSummary([
      { id: 'i1', productId: 'X', category: 'Controls', quantity: 3 },
    ]);
    const data = JSON.parse((result.content[0] as any).text);

    expect(data['Controls'].quantity).toBe(3);
    expect(data['Controls'].totalCost).toBe(0);
  });

  it('accumulates quantity and totalCost correctly across multiple categories', async () => {
    const result = await callSummary([
      { id: 'i1', productId: 'D1', category: 'Displays', quantity: 2, cost: 4000 },
      { id: 'i2', productId: 'A1', category: 'Audio',    quantity: 1, cost: 1500 },
      { id: 'i3', productId: 'D2', category: 'Displays', quantity: 1, cost: 3000 },
      { id: 'i4', productId: 'A2', category: 'Audio',    quantity: 2, cost:  800 },
    ]);
    expect(mc.getProject).toHaveBeenCalledWith('p1');
    const data = JSON.parse((result.content[0] as any).text);

    expect(data['Displays'].quantity).toBe(3);          // 2+1
    expect(data['Displays'].totalCost).toBe(11000);     // 2*4000+1*3000
    expect(data['Audio'].quantity).toBe(3);             // 1+2
    expect(data['Audio'].totalCost).toBe(3100);         // 1*1500+2*800
  });
});

// ---------------------------------------------------------------------------
// REGRESSION — real SI PascalCase response shape (the original bug).
//
// The D-Tools SI /SI/Subscribe/Projects endpoint returns PascalCase keys
// (Items, UnitCost, UnitPrice, ComponentId, Quantity, Category). The aggregate
// tools must parse this shape via getProjectNormalized — NOT camelCase. These
// fixtures mirror a real project pull (e.g. Sargood Z-Block) and would have
// caught the "no items" bug at its source.
// ---------------------------------------------------------------------------

describe('REGRESSION: SI PascalCase response shape (Items/UnitCost/UnitPrice)', () => {
  // Real-shape fixture: note PascalCase keys exactly as SI sends them.
  const siItems = [
    { Id: '1', TypeId: 1, ComponentId: 'Z115-HA-001', Manufacturer: 'Bettear',
      Model: 'B-CASTER-S-WHT', Category: 'Hearing Assist', Quantity: 1,
      UnitCost: 2802.17, UnitPrice: 4203.04 },
    { Id: '2', TypeId: 1, ComponentId: 'Z220-DISP-001', Manufacturer: 'Sony',
      Model: 'FW-85BZ40', Category: 'Displays', Quantity: 2,
      UnitCost: 3000, UnitPrice: 5500 },
    { Id: '3', TypeId: 1, ComponentId: 'Z330-AUD-001', Manufacturer: 'Bose',
      Model: 'L1-Pro16', Category: 'Audio', Quantity: 1,
      UnitCost: 1800, UnitPrice: 2400 },
  ];

  it('analyze_project_profitability parses SI PascalCase (was always "no items")', async () => {
    mc.getProject.mockResolvedValueOnce({
      id: 'p1', name: 'Sargood Z-Block', items: siItems,
    });
    const result = await mcpClient.callTool({
      name: 'analyze_project_profitability', arguments: { id: 'p1' },
    });
    expect((result.content[0] as any).text).not.toContain('no items');
    const data = JSON.parse((result.content[0] as any).text);
    // cost = 2802.17*1 + 3000*2 + 1800*1 = 10602.17
    // revenue = 4203.04*1 + 5500*2 + 2400*1 = 17603.04
    expect(data.totalCost).toBeCloseTo(10602.17, 2);
    expect(data.totalRevenue).toBeCloseTo(17603.04, 2);
    expect(data.totalProfit).toBeCloseTo(7000.87, 2);
    expect(data.grossMargin).toBeCloseTo(7000.87 / 17603.04, 6);
  });

  it('get_equipment_summary groups SI PascalCase items by Category', async () => {
    mc.getProject.mockResolvedValueOnce({
      id: 'p1', name: 'Sargood Z-Block', items: siItems,
    });
    const result = await mcpClient.callTool({
      name: 'get_equipment_summary', arguments: { id: 'p1' },
    });
    expect((result.content[0] as any).text).not.toContain('no equipment items');
    const data = JSON.parse((result.content[0] as any).text);
    expect(data['Hearing Assist'].quantity).toBe(1);
    expect(data['Hearing Assist'].totalCost).toBeCloseTo(2802.17, 2);
    expect(data['Displays'].quantity).toBe(2);
    expect(data['Displays'].totalCost).toBeCloseTo(6000, 2);
    expect(data['Audio'].quantity).toBe(1);
    expect(data['Audio'].totalCost).toBeCloseTo(1800, 2);
  });

  it('falls back to ComponentId as grouping key when Category is absent', async () => {
    const noCategory = [
      { Id: '1', ComponentId: 'Z999-ONLY-001', Quantity: 3, UnitCost: 100, UnitPrice: 200 },
    ];
    mc.getProject.mockResolvedValueOnce({
      id: 'p1', name: 'Test', items: noCategory,
    });
    const result = await mcpClient.callTool({
      name: 'get_equipment_summary', arguments: { id: 'p1' },
    });
    const data = JSON.parse((result.content[0] as any).text);
    expect(data['Z999-ONLY-001']).toBeDefined();
    expect(data['Z999-ONLY-001'].quantity).toBe(3);
    expect(data['Z999-ONLY-001'].totalCost).toBeCloseTo(300, 2);
  });
});
