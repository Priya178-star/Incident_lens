# Code0 (`frigga.code0`) — Hands-On Workflow Guide for Your Submission

Frigga Cloud Labs evaluates **AI tool usage (15%)** and **independent understanding (5%)** specifically around **how genuinely you use Code0**, verify its suggestions, and explain every part of your implementation.

> **Never fabricate AI logs.** Install Code0 in VS Code, run the 5 real activities below on **IncidentLens**, verify each output yourself, and paste your real observations into the **AI Development Experience** table in `README.md`.

---

## Step 0: Install Code0 in VS Code
1. Open this folder (`Frigga_project`) in VS Code.
2. Open Extensions (`Ctrl+Shift+X`) and install **CodeZero / Code0** (`frigga.code0`) from the VS Code Marketplace:
   https://marketplace.visualstudio.com/items?itemName=frigga.code0
3. Let Code0 index your workspace locally so it builds context across `backend/` and `frontend/`.
4. Connect your preferred provider/agent inside Code0 (as prompted in the extension sidebar).

---

## 5 Recommended Real Code0 Activities to Run & Document

### Activity 1 — Cross-Stack Architecture & Request Flow Understanding
- **What to ask Code0:**
  > *"Trace the end-to-end flow when a user clicks 'Resolved' on an incident in `IncidentDetailPage.jsx`, all the way through `client.js`, Express routes, `incidentController.js`, `serviceSync.js`, and MongoDB."*
- **What to independently verify:**
  - Confirm the exact files and functions it cites (`transitionIncidentStatus`, `validateResolutionPayload`, `syncServiceHealth`).
  - Confirm that `service.status` changes from `degraded` → `operational` when the last active incident on that service is resolved.
- **Record in README:** Did Code0 catch any subtle detail or edge case in the flow?

### Activity 2 — API Security & Validation Audit
- **What to ask Code0:**
  > *"Review `backend/src/middleware/auth.js`, `backend/src/routes/`, and `backend/src/validators/` for any missing validation, role check gaps, or error-handling leaks."*
- **What to independently verify:**
  - Test hitting `GET /api/v1/incidents` without an `Authorization` header (expect `401`).
  - Test creating an incident with an invalid ObjectId or 2-character title (expect `400` `VALIDATION_ERROR`).
  - Check whether `deleteService` should stay available to `engineer` or be restricted to `admin` — if you adjust it, commit the change with a clear Git message!

### Activity 3 — MongoDB Aggregation Pipeline Review & Optimization
- **What to ask Code0:**
  > *"Inspect `backend/src/controllers/analyticsController.js`. Explain how the `$facet` pipeline computes MTTR, weekly trends, and top services. Are there any edge cases with empty collections, timezones, or missing indexes?"*
- **What to independently verify:**
  - Call `GET /api/v1/analytics/dashboard` against your seeded MongoDB Atlas DB.
  - Manually calculate the average of `durationMinutes` across the 6 resolved seeded incidents (`(22 + 66 + 54 + 84 + 42 + 45) / 6 = 52.17 ≈ 52m`) and verify the dashboard matches!

### Activity 4 — Refactor or Feature Enhancement (Make One Commit Your Own!)
Pick **one small meaningful enhancement** using Code0 so evaluators see real engineering ownership in your Git history:
- Option A: Add a **Service filter dropdown** on `IncidentsPage.jsx`.
- Option B: Add a **Copy CLI command** button next to each `cmd-snippet` in `RunbooksPage.jsx` and `IncidentDetailPage.jsx`.
- Option C: Add a **CSV export** option for filtered incidents.
- **What to independently verify:** Test the feature in the browser, inspect the Git diff inside Code0's visual Git client, and commit it cleanly.

### Activity 5 — Unit Test Expansion & Verification
- **What to ask Code0:**
  > *"Look at `backend/tests/incidentRules.test.js` and suggest 3–4 edge-case unit tests we're missing (e.g., `slaStatus` breach boundary, Markdown pipe escaping in timeline notes, invalid severity inputs)."*
- **What to independently verify:**
  - Add the best edge-case tests to `backend/tests/incidentRules.test.js`.
  - Run `npm --prefix backend test` and confirm every test passes!

---

## Git Workflow Tip
Use Code0's built-in visual Git client to make clean, focused commits rather than one giant dump:
1. `feat: scaffold IncidentLens MERN backend & frontend`
2. `fix/refactor: <improvement you made during Code0 review>`
3. `test: add edge-case unit tests for postmortem & lifecycle rules`
4. `docs: add screenshots, demo link, and verified Code0 workflow log`

That commit history alone makes reviewers immediately trust that you understand and actively engineered the codebase!
