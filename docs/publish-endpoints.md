---
layout: default
title: Publish Endpoints Notes
nav_order: 8
---

# Publish Endpoints — Live API Notes

This page documents hard-won, live-verified findings about the D-Tools SI `Publish/*` endpoints that aren't covered (or are wrong) in [API Reference](api-reference). Read this before touching `create*`/`update*` methods in `src/lib/dtools-client.ts`.

Confirmed live against `https://api.d-tools.com` on 2026-07-09.

---

## The four bugs that were actually one investigation

1. **`id` was being stripped entirely.** The API upserts by `Id` — it must be a real GUID. A prior fix saw a 400 when sending a literal id like `"p1"` and concluded "sending an id causes a 400," so it stripped the field. The real fix: always send `Id`, generating one with `crypto.randomUUID()` when the caller didn't supply a GUID.

2. **Wrapper shape is inconsistent per entity, not uniform.** There's no single rule:
   - `Publish/Projects`, `Publish/Task`, `Publish/UpdateTask` — **flat body**, no wrapper.
   - `Publish/Clients` — **wrapped**, `{ "clients": [ {...} ] }`. Sending flat here 400s with `"Client list must have at least one client."`
   - Don't assume; confirm each endpoint independently (see "How to test" below).

3. **All Publish endpoints are async — a 200 only means "queued," not "done."** The response is `{ MessageId }`. Poll `GET /SI/Message/PublishedMessageStatus?messageId=...` until `StatusId` is `2` (imported) or `3` (failed, with `ErrorMessage`). `StatusId 1` = pending.

4. **Pending can outlast any reasonable poll window.** D-Tools appears to sometimes import via a desktop-client sync pass rather than a server-side worker — a real project took over 3 minutes and never reached `StatusId 2` from this API's point of view, despite visibly existing in the D-Tools UI. Treat exhausted retries as **still pending, not failed**. `publishAndPoll()` in `dtools-client.ts` returns `{ statusId: 1 }` after `maxRetries` instead of throwing; tool handlers report this via `describePublishResult()` as "queued, still pending" rather than an error.

All four bugs were masked by the same root problem: **error responses were swallowed**. `err.message` on an axios error is just `"Request failed with status code 400"` — the actual validation reason is in `err.response.data`. `formatApiError()` (`src/lib/errors.ts`) now surfaces it; use it in any new catch block that wraps a D-Tools API call.

---

## Per-entity behavior (as currently implemented)

| Entity | Endpoint | Body shape | Notes |
| :--- | :--- | :--- | :--- |
| Project (create/edit) | `POST /SI/Publish/Projects` | Flat, PascalCase, `Id` included | `Client` is a **plain name string**, not a `clientId` reference. D-Tools resolves-or-creates the client internally on project publish — there is no separate client-linking step. **This same flat body is ALSO the correct way to edit a project** — re-publish by the same `Id` (upsert). Follows **omit=preserve / send=replace** semantics (verified live 2026-07-20). See "Project edit strategy" and "BOM" below. |
| Project item add (BOM) | `POST /SI/Publish/Projects/Update` | Flat `{ ProjectId, NewProjectItems:[{ Id, TypeId, ComponentId, Quantity, LocationId, Description }] }` | Add-only. `ComponentId` = the **product `Id`** from `GET /SI/Subscribe/ProductCatalogs?id=<catalogContainerId>` (NOT the catalog container id). `LocationId` = a project Location `Id` from `get_project` (numeric string like `"2"` on this account). `TypeId 1` = Product. Item imports usually take the slower desktop-sync pass → report `StatusId 1` (pending), which is a successful queue, not a failure. |
| Task | `POST /SI/Publish/Task` | Flat | Uses `IntegrationId`, not `Id`. `ProjectId` is REQUIRED (must already exist in SI) or the publish 400s. |
| Task update | `POST /SI/Publish/UpdateTask` | `{ TaskId, UpdateFields: [{ TaskFieldId, Value }] }` | Field-id map: 1=Name, 2=Description, 3=StartDate, 4=EndDate, 5=Status, 6=PercentComplete, 7=Notes. |
| Client | `POST /SI/Publish/Clients` | `ClientList` envelope: `{ Id, Name, Description, Clients: [{...}] }` — **NOT** a bare `{ clients:[...] }`. See note below. | The historical 400 "Client list 'Name' property value cannot be empty" came from the missing outer `Id`/`Name`. With the proper `ClientList` envelope and a caller-supplied inner `Client.Id` GUID (D-Tools upserts by it), create works. |
| Service Order | `POST /SI/Publish/ServiceOrder` | Flat, `IntegrationId` included (optional GUID) | Shape carried over from the Project/Task pattern; not independently confirmed live the way Project was. |

## Project edit strategy — settled (2026-07-20)

Two candidate strategies were evaluated live for `updateProject()`:

1. **`POST /SI/Publish/Projects/Update` with `UpdateFields`.** The docs' JSON sample shows each entry is `{ "ProjectFieldId": <int>, "Value": <string> }` (sample id `64`) — **not** `{ Id, Value }`. The **project-level `ProjectFieldId` enum is not published anywhere** (the doc only defines the *item*-field enum: `Quantity=1, SerialNumber=2, … Location=9, System=10, …`). Probing is a dead end: a POST with an unknown/wrong field id still returns `200`/"Project updated successfully" (that only means *queued*), and the async import status commonly never leaves `StatusId 1` in any poll window — so a field that silently does nothing is indistinguishable from one that worked. **Rejected as unreliable / silent-failure-prone.**

2. **Merge-then-re-publish by `Id` to `POST /SI/Publish/Projects` (chosen).** `/Publish/Projects` upserts by `Id` and follows **omit=preserve / send=replace**: a metadata-only re-publish that *omits* `Locations` and `Items` leaves the project's locations and BOM intact and reaches `StatusId 2` (verified live). Because `Name`/`Client` are **Required**, `updateProject()` first does `GET /SI/Subscribe/Projects?id=…` and merges the existing `Name`/`Client` when the caller didn't supply them.

**Bug fixed in the process:** the prior `updateProject()` forced `body.Locations = []`. Since `Locations` is *send=replace*, that would **wipe** a project's locations on any metadata edit. `updateProject()` now only sends `Locations` when the caller explicitly provides them; `createProject()` still sends `[]` (correct for a brand-new project).

## BOM publishing — `add_project_items` (2026-07-20)

`create_project` used to accept an `items` array that was **silently dropped** (its `{ productId, cost, price }` shape is not the `/Publish/Projects` `Items` shape). `items` has been **removed** from `create_project`/`update_project`; publish a BOM via the new `add_project_items` tool → `addProjectItems(projectId, items[])` → `POST /SI/Publish/Projects/Update` with `NewProjectItems` (see table row above). Verified live against the real account (payload accepted, `MessageId` returned, import pending via the desktop-sync path — same behavior as the `push_items.mjs` probe). Updating/deleting existing items (`UpdateProjectItems` / `SIItemIdsToDelete`) remains out of scope.

## `create_client` / `Publish/Clients` — repaired (2026-07-20)

The historical identical 400 —

```json
{"Message":"Client list 'Name' property value cannot be empty."}
```

— was a **code bug, not an API limitation.** The docs (`POST-Publish-Clients.html` → `ClientList` model) show the body must be `{ Id, Name, Description, Clients:[Client] }`. The old code sent `{ clients:[...] }` with no outer `Id`/`Name`, so the wrapper's required `Name` was empty and every shape variation hit the same 400 (including the "garbage key" test, which still lacked the wrapper `Name`).

**Fix:** `createClient()`/`updateClient()` now send the proper `ClientList` envelope with a generated outer `Id`/`Name` and the inner `Client.Id` as a caller-supplied GUID (D-Tools upserts by it). This should now work on the same account. If a specific account STILL 400s with the correct envelope, then and only then treat it as account-level — fall back to passing the client name into `create_project` instead.

---

## How this was diagnosed (methodology for next time)

The running MCP server is a long-lived `node dist/index.js` process (see `.mcp.json`) — **editing and rebuilding `src/` does nothing until the MCP connection is reconnected** (`/mcp` in Claude Code, or restart the client). Each code-change hypothesis costs a full edit → build → reconnect → retry cycle, which is slow for exploratory API probing.

Faster loop for future investigations: source the API key from this repo's `.env` (never hardcode it in a command) and hit the live API directly with curl, iterating on payload shape in seconds instead of minutes:

```bash
set -a && source .env && set +a
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST "https://api.d-tools.com/SI/Publish/Projects" \
  -H "X-DTSI-ApiKey: $DTOOLS_API_KEY" -H "Content-Type: application/json" \
  -d '{"Id": "<a-test-guid>", "Name": "probe", "Client": "TEST", "Locations": []}'
```

Because D-Tools upserts by `Id`, reusing the same fixed test GUID across attempts updates in place rather than creating duplicate junk records — safe to iterate repeatedly.

Useful diagnostic side-channel: `GET /SI/Subscribe/Projects` (no filters, or with an existing project's `id`) returns real records with real field names — e.g. it revealed that projects carry both `ClientId` (D-Tools-assigned GUID) and `Client` (the name string), which is what led to the "Project takes a client name, not a client id" fix. When stuck on an unknown field name for an entity, check what the corresponding `Subscribe/*` read endpoint actually returns first.

Once a live curl round-trip confirms a payload shape works, port it into `dtools-client.ts`, update the corresponding unit test expectations in `src/__tests__/dtools-client.test.ts`, rebuild, and reconnect once to confirm through the actual MCP tool (not just curl) before calling it done.
