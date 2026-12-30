# IncidentLens Architecture & API Reference

## High-Level System Architecture

```mermaid
flowchart LR
    UI["React 18 + Vite UI<br/>(Dashboard, War Room, Services, Runbooks)"]
    API["Express.js REST API<br/>(/api/v1/* + Helmet + CORS + Rate Limit)"]
    MW["Middleware Pipeline<br/>(JWT Auth -> Zod Validate -> Error Handler)"]
    CTRL["Controllers & Domain Rules<br/>(incidentRules, serviceSync, postmortemGenerator)"]
    DB[("MongoDB Atlas<br/>users, services, runbooks,<br/>incidents, actionitems, counters")]

    UI -->|"HTTPS JSON + Bearer JWT"| API
    API --> MW
    MW --> CTRL
    CTRL -->|"Mongoose ODM & $facet Aggregations"| DB
```

## Data Model Relationships

```mermaid
erDiagram
    SERVICE ||--o{ INCIDENT : "affected by"
    SERVICE ||--o{ RUNBOOK : "has playbooks"
    RUNBOOK ||--o{ INCIDENT : "snapshots checklist into"
    INCIDENT ||--o{ ACTION_ITEM : "produces follow-ups"
    USER ||--o{ INCIDENT : "opens"
```

## Key Engineering Design Decisions

1. **Atomic Incident Codes (`Counter` model)**
   - Uses `findByIdAndUpdate(..., { $inc: { seq: 1 } }, { upsert: true })` so concurrent requests never generate duplicate `INC-xxxx` codes.
2. **Enforced State Machine (`incidentRules.js`)**
   - Status transitions are validated server-side, not just hidden in the UI.
   - Transitioning to `Resolved` requires non-empty `rootCause` and `mitigation` fields (minimum 8 chars) and automatically computes `durationMinutes`.
3. **Derived Service Health (`serviceSync.js`)**
   - Service status (`operational`, `degraded`, `major_outage`) is recomputed from active incidents whenever an incident is created, transitioned, moved between services, or deleted.
4. **Snapshot Checklists**
   - When a runbook is attached to an incident, its steps are copied into `incident.checklistProgress`. Editing a runbook later does not mutate historical postmortem records.
5. **Single-Roundtrip Analytics (`$facet`)**
   - `GET /api/v1/analytics/dashboard` uses MongoDB `$facet` to return KPI summaries, severity distributions, status counts, 6-week trends, and top affected services (`$lookup`) efficiently.

## REST API Reference (`/api/v1`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server health check & uptime |
| `POST` | `/auth/register` | Public | Register a new engineer account |
| `POST` | `/auth/login` | Public | Email/password sign in |
| `POST` | `/auth/demo` | Public | 1-click demo engineer session |
| `GET` | `/auth/me` | JWT | Current authenticated user |
| `GET` | `/analytics/dashboard` | JWT | MongoDB `$facet` MTTR/SLA/trend analytics |
| `GET` | `/services` | JWT | List services with 30d uptime metrics |
| `GET` | `/services/:id` | JWT | Service detail + recent incidents & runbooks |
| `POST` | `/services` | JWT | Create a service |
| `PATCH` | `/services/:id` | JWT | Update a service |
| `DELETE` | `/services/:id` | JWT | Delete unused service (409 if referenced) |
| `GET` | `/runbooks` | JWT | List/search runbooks |
| `GET` | `/runbooks/:id` | JWT | Single runbook |
| `POST` | `/runbooks` | JWT | Create runbook with steps |
| `PATCH` | `/runbooks/:id` | JWT | Update runbook |
| `DELETE` | `/runbooks/:id` | JWT | Delete runbook |
| `GET` | `/incidents` | JWT | Filter/search incidents |
| `GET` | `/incidents/:id` | JWT | Incident detail + linked action items |
| `POST` | `/incidents` | JWT | Declare incident & snapshot runbook checklist |
| `PATCH` | `/incidents/:id` | JWT | Update metadata / RCA / mitigation / runbook |
| `POST` | `/incidents/:id/transition` | JWT | Validated status transition + health sync |
| `POST` | `/incidents/:id/timeline` | JWT | Append live timeline entry |
| `PATCH` | `/incidents/:id/checklist/:itemId` | JWT | Toggle checklist step completion |
| `GET` | `/incidents/:id/postmortem` | JWT | Generate Markdown postmortem (`?format=download` optional) |
| `DELETE` | `/incidents/:id` | JWT | Delete incident, cascade action items & resync health |
| `GET` | `/action-items` | JWT | List/filter action items |
| `POST` | `/action-items` | JWT | Create action item linked to an incident |
| `PATCH` | `/action-items/:id` | JWT | Update action item status/owner/dueDate |
| `DELETE` | `/action-items/:id` | JWT | Delete action item |
