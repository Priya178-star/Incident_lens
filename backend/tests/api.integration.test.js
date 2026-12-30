/**
 * Live API smoke / integration tests.
 * Run against a started & seeded backend server:
 *   Terminal 1: npm run seed && npm run dev
 *   Terminal 2: npm run test:live
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const BASE_URL = process.env.TEST_API_URL || "http://localhost:5000/api/v1";

async function apiFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

test("full API workflow: health -> demo auth -> CRUD -> guarded resolution -> postmortem -> cleanup", async () => {
  // 1. Health check
  const health = await apiFetch("/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.data.status, "ok");

  // 2. Protected route rejects missing token
  const unauth = await apiFetch("/incidents");
  assert.equal(unauth.status, 401);

  // 3. Demo login
  const auth = await apiFetch("/auth/demo", { method: "POST" });
  assert.equal(auth.status, 200);
  assert.ok(auth.json.data.token);
  const headers = { Authorization: `Bearer ${auth.json.data.token}` };

  // 4. Analytics & services
  const [analytics, services] = await Promise.all([
    apiFetch("/analytics/dashboard", { headers }),
    apiFetch("/services", { headers }),
  ]);
  assert.equal(analytics.status, 200);
  assert.equal(services.status, 200);
  assert.ok(services.json.data.length > 0);
  const serviceId = services.json.data[0]._id;

  // 5. Validation error on short title
  const badCreate = await apiFetch("/incidents", {
    method: "POST",
    headers,
    body: { title: "Bad", severity: "P2", service: serviceId },
  });
  assert.equal(badCreate.status, 400);
  assert.equal(badCreate.json.error.code, "VALIDATION_ERROR");

  // 6. Create valid incident
  const created = await apiFetch("/incidents", {
    method: "POST",
    headers,
    body: {
      title: "Smoke test incident for automated API validation",
      severity: "P3",
      service: serviceId,
      summary: "Created by api.integration.test.js",
    },
  });
  assert.equal(created.status, 201);
  const incidentId = created.json.data._id;

  // 7. Reject resolve without rootCause / mitigation
  const blockedResolve = await apiFetch(`/incidents/${incidentId}/transition`, {
    method: "POST",
    headers,
    body: { status: "Resolved" },
  });
  assert.equal(blockedResolve.status, 400);
  assert.equal(blockedResolve.json.error.code, "RESOLUTION_DETAILS_REQUIRED");

  // 8. Append timeline & resolve properly
  const timeline = await apiFetch(`/incidents/${incidentId}/timeline`, {
    method: "POST",
    headers,
    body: { type: "investigation", message: "Verified smoke test reproduction." },
  });
  assert.equal(timeline.status, 201);

  const resolved = await apiFetch(`/incidents/${incidentId}/transition`, {
    method: "POST",
    headers,
    body: {
      status: "Resolved",
      rootCause: "Simulated root cause for automated verification.",
      mitigation: "Cleaned up synthetic incident during smoke test.",
    },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.json.data.status, "Resolved");
  assert.ok(resolved.json.data.durationMinutes >= 1);

  // 9. Export Markdown postmortem
  const pm = await apiFetch(`/incidents/${incidentId}/postmortem`, { headers });
  assert.equal(pm.status, 200);
  assert.match(pm.json.data.markdown, /Smoke test incident/);

  // 10. Cleanup
  const deleted = await apiFetch(`/incidents/${incidentId}`, {
    method: "DELETE",
    headers,
  });
  assert.equal(deleted.status, 200);
});
