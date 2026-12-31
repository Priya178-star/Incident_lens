<<<<<<< HEAD
# IncidentLens — Cloud Incident, Runbook & Blameless Postmortem Hub

> A full-stack **MERN** reliability command center built for the **Frigga Cloud Labs** Software Developer Intern technical assessment.

IncidentLens helps engineering and DevOps teams move away from scattered Slack threads and spreadsheets during production outages. It connects **service ownership**, **enforced incident workflows**, **live timelines**, **executable runbook checklists**, **MongoDB aggregation MTTR analytics**, and **one-click blameless Markdown postmortems** in one clean workspace.

---

## Core Features & User Workflows

1. **Service Catalog & Ownership Registry (`/services`)**
   - Register microservices with owning team, primary owner, environment (`prod` / `staging` / `dev`), tier (`tier-0`–`tier-2`), SLA target %, and repository link.
   - Live service health (`Operational`, `Degraded`, `Major Outage`) is **automatically derived** whenever incidents are opened, updated, resolved, or deleted.
   - Computes 30-day uptime % and incident downtime per service.

2. **Incident Lifecycle Engine (`/incidents` & `/incidents/:id`)**
   - Human-readable auto-incremented incident codes (`INC-1001`, `INC-1002`, ...) generated atomically via a MongoDB `Counter` collection.
   - Strict status transition guardrails (`Investigating → Identified → Monitoring → Resolved`).
   - **Blameless postmortem hygiene**: API blocks resolving an incident unless `rootCause` and `mitigation` are provided.
   - Live timestamped war-room timeline (`investigation`, `mitigation`, `communication`, `status_change`, `note`).
   - Search and filter by code, title, assignee, tags, severity (`P1`–`P4`), and status.

3. **Executable Runbooks Library (`/runbooks`)**
   - Maintain reusable troubleshooting playbooks with CLI commands linked to services/categories (`Database`, `Kubernetes`, `Networking`, `Deployment`, `Auth/Security`).
   - Attaching a runbook snapshots its steps into an interactive checklist inside the incident war room.
   - Copy CLI commands directly to the clipboard using the Copy Command button.

4. **Reliability Analytics Dashboard (`/`)**
   - Powered by a single MongoDB `$facet` aggregation pipeline calculating:
     - Active incidents & active P1/P2 count
     - Overall **MTTR** (Mean Time To Resolution) and MTTR per severity
     - **SLA target attainment %**
     - 6-week incident volume trend (total vs. high-severity)
     - Most affected services (`$lookup` join)

5. **Follow-Up Action Items (`/action-items`)**
   - Track preventive postmortem tasks (`Open` → `In Progress` → `Done`) with owner, priority, due date, and back-link to the originating incident.

6. **One-Click Blameless Postmortem Export**
   - Generates a structured Markdown `.md` report containing metadata, SLA status, duration, impact, root cause, timeline table, checklist status, action items, and lessons learned — copyable or downloadable instantly.

7. **Authentication & Theme**
   - JWT authentication with `bcryptjs` password hashing, rate-limited auth endpoints, and a **1-click Demo Workspace** login (`demo@incidentlens.dev`).
   - Persistent Light / Dark mode toggle.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, React Router v6, Lucide Icons, custom responsive CSS & SVG charts |
| Backend | Node.js (≥ 18.18), Express.js 4, Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Morgan, `express-rate-limit` |
| Database | MongoDB Atlas (or local MongoDB) with Mongoose 8 ODM & Aggregation Pipelines |
| Testing | Node.js built-in test runner (`node --test` + `node:assert/strict`) |
| AI Tooling | Code0 VS Code Extension (`frigga.code0`) |

---

## Application Architecture

```
Frigga_project/
├── backend/
│   ├── src/
│   │   ├── config/          # env validation & Mongoose connection
│   │   ├── models/          # User, Counter, Service, Runbook, Incident, ActionItem
│   │   ├── middleware/      # JWT auth, Zod validator, centralized error handler
│   │   ├── validators/      # Request payload Zod schemas
│   │   ├── utils/           # AppError, asyncHandler, incidentRules, postmortemGenerator, serviceSync
│   │   ├── controllers/     # REST business logic & MongoDB $facet analytics
│   │   ├── routes/          # Express /api/v1/* routers
│   │   ├── scripts/seed.js  # Realistic DevOps demo seed data
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # Entry point + graceful shutdown
│   └── tests/
│       ├── incidentRules.test.js      # Pure unit tests (no DB required)
│       └── api.integration.test.js    # End-to-end live API smoke tests
└── frontend/
    └── src/
        ├── api/client.js    # Fetch wrapper with JWT header & ApiError normalization
        ├── context/         # AuthContext (session restore, login, register, demoLogin)
        ├── components/      # Layout, Charts (SVG), StatusBadge, Modal, Toast, ErrorBoundary
        ├── pages/           # Auth, Dashboard, Incidents, IncidentDetail, Services, Runbooks, ActionItems
        └── utils/format.js  # Duration, relative time & transition helpers
```

For API endpoint details and architecture diagram, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Setup & Installation

### Prerequisites
- **Node.js** `>= 18.18.0` and `npm`
- **MongoDB Atlas** free cluster URI (recommended) — or local MongoDB Community Server

### 1. Clone the Repository
```bash
git clone https://github.com/Priya178-star/Incident_lens.git
cd Incident_lens
```

### 2. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```
*(Or simply run `npm run install:all` from the repository root.)*

### 3. Configure Environment Variables

**Backend (`backend/.env`):**
Copy `backend/.env.example` to `backend/.env` and update values:
```bash
cp backend/.env.example backend/.env
```
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/incidentlens?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_strong_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
DEMO_MODE=true
```
> **Local MongoDB fallback:** set `MONGO_URI=mongodb://127.0.0.1:27017/incidentlens`

**Frontend (`frontend/.env` — optional):**
In local development, Vite automatically proxies `/api` to `http://localhost:5000`, so no frontend `.env` is required. Only set `VITE_API_URL` if deploying the frontend separately.

### 4. Seed Realistic Demo Data
```bash
npm --prefix backend run seed
```
This creates:
- Demo engineer account: `demo@incidentlens.dev` / `DemoPass@123` (also available via the **1-Click Demo Workspace** button)
- 6 microservices (`auth-gateway`, `billing-api`, `k8s-scheduler`, `postgres-primary`, `notification-worker`, `edge-cdn-proxy`)
- 4 troubleshooting runbooks with real CLI commands
- 8 incidents (2 active + 6 resolved spanning the past 5 weeks)
- 6 preventive action items

---

## Running the Application

Open two terminals from the project root:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```bash
npm --prefix backend run dev
```

**Terminal 2 — React Frontend (`http://localhost:5173`):**
```bash
npm --prefix frontend run dev
```

Visit `http://localhost:5173` and click **Explore Demo Workspace (1-Click)** or create a new account.

---

## Testing & Validation

### Unit Tests (No database required)
Tests lifecycle transitions, duration calculations, service status derivation, MTTR math, resolution guardrails, and Markdown postmortem generation:
```bash
npm --prefix backend test
```

### Live API Integration Smoke Test (Requires running seeded backend)
Tests `/health`, JWT rejection, demo login, Zod validation errors, full incident lifecycle, timeline updates, resolution guardrails, Markdown export, and cleanup:
```bash
npm --prefix backend run test:live
```

### Frontend Production Build Check

```bash
npm --prefix frontend run build

### Verified Test Results
- **Unit tests (`npm --prefix backend test`):** `7/7` passed (`137.8ms`) — lifecycle transitions, duration calculation, service health derivation, MTTR math, resolution guardrails, and Markdown postmortem export.
- **Live API integration test (`npm --prefix backend run test:live`):** `1/1` passed (`5.4s`) — full workflow against MongoDB Atlas (`health → 401 guard → demo auth → analytics/services → Zod validation → create → blocked resolve → timeline → resolve → postmortem → cleanup`).
- **Frontend production build:** Successfully built using Vite 6.4.6 in 2.35s.
  - 1600 modules transformed.
  - JavaScript bundle: 251.61 kB (73.93 kB gzip).
  - CSS bundle: 15.21 kB (4.06 kB gzip).
---

## Screenshots

### Reliability Overview (Light Mode)
![Reliability Overview Light Mode](docs/screenshots/dashboard-light.png)

### Reliability Overview (Dark Mode)
![Reliability Overview Dark Mode](docs/screenshots/dashboard-dark.png)

### Incident War Room (`INC-1007`) — Stepper, Root Cause & Runbook Checklist
![Incident War Room](docs/screenshots/incident-warroom.png)

### One-Click Blameless Markdown Postmortem Export
![Postmortem Export Modal](docs/screenshots/postmortem-export.jpg)

### Service Catalog & Derived Live Health
![Service Catalog](docs/screenshots/services-catalog.png)

---

## AI Development Experience (Code0 VS Code Extension)

| # | Development Activity | How Code0 Helped | What I Independently Verified | Final Outcome |
| --- | --- | --- | --- | --- |
| 1 | Incident Workflow Understanding | Helped trace the incident resolution flow from the frontend to the backend and MongoDB. | Reviewed `IncidentDetailPage.jsx`, API calls, routes, controller and service synchronization logic. | Understood how an incident moves to Resolved and how service health is updated. |
| 2 | Backend Validation and Security Review | Reviewed authentication, authorization, routes and validation logic and suggested possible improvements. | Examined middleware, route permissions, validators and error-handling logic. | Identified areas that may need stronger validation and security checks. |
| 3 | Frontend Copy Command Feature | Helped with the reusable Copy Command button for runbook commands and incident checklists. | Ran the frontend production build successfully using `npm --prefix frontend run build`. | Frontend build completed successfully with 1600 modules transformed. |
| 4 | Frontend Error/Edge-Case Debugging | Helped inspect frontend components and understand possible issues. | Reviewed the affected frontend files. | Improved understanding of frontend component behaviour. |
| 5 | Test Coverage Review | Suggested additional edge-case tests for resolution validation, service status and MTTR calculations. | Reviewed the suggested test cases and existing test logic. | Identified additional test cases for improving test coverage. |

## Known Limitations & Future Improvements

- **Single-tenant workspace:** All authenticated users currently share one global organization catalog. Multi-tenant org scoping (`orgId` on every model) is the natural next step.
- **No real-time WebSocket updates:** Active incident timelines refresh on action/navigation rather than streaming via Socket.IO / SSE.
- **No external alert integrations:** Webhook ingestion from Prometheus Alertmanager / Grafana / PagerDuty and outbound Slack notifications are not yet wired.
- **Rate limiter in memory:** `express-rate-limit` uses the default in-memory store; Redis store should be used when scaling horizontally across multiple Node instances.
- **No pagination on large lists:** Service/incident lists return full filtered results; cursor-based pagination should be added for 10,000+ incident histories.

---

## Author

**Priyanka S V** — Software Developer Intern Candidate, Frigga Cloud Labs
=======
# Incident_lens
>>>>>>> ec08950388e90acd0f379c220c640430c3a30e99
