const test = require("node:test");
const assert = require("node:assert/strict");

const {
  canTransitionStatus,
  calculateDurationMinutes,
  deriveServiceStatus,
  calculateMttr,
  formatDuration,
  validateResolutionPayload,
} = require("../src/utils/incidentRules");
const { generatePostmortemMarkdown } = require("../src/utils/postmortemGenerator");

test("canTransitionStatus enforces valid incident lifecycle transitions", () => {
  assert.equal(canTransitionStatus("Investigating", "Identified"), true);
  assert.equal(canTransitionStatus("Investigating", "Resolved"), true);
  assert.equal(canTransitionStatus("Identified", "Monitoring"), true);
  assert.equal(canTransitionStatus("Monitoring", "Resolved"), true);
  assert.equal(canTransitionStatus("Resolved", "Investigating"), true);

  // Disallowed transitions
  assert.equal(canTransitionStatus("Investigating", "Investigating"), false);
  assert.equal(canTransitionStatus("Monitoring", "Investigating"), false);
  assert.equal(canTransitionStatus("Resolved", "Monitoring"), false);
  assert.equal(canTransitionStatus("Resolved", "Identified"), false);
});

test("calculateDurationMinutes computes rounded elapsed minutes and rejects invalid ranges", () => {
  const start = "2026-12-01T10:00:00.000Z";
  assert.equal(calculateDurationMinutes(start, "2026-12-01T10:00:15.000Z"), 1);
  assert.equal(calculateDurationMinutes(start, "2026-12-01T10:42:00.000Z"), 42);
  assert.equal(calculateDurationMinutes(start, "2026-12-01T11:30:00.000Z"), 90);
  assert.equal(calculateDurationMinutes(start, "2026-12-01T09:55:00.000Z"), null);
  assert.equal(calculateDurationMinutes("invalid", "2026-12-01T10:10:00.000Z"), null);
});

test("deriveServiceStatus maps active incident severities to service health", () => {
  assert.equal(deriveServiceStatus([]), "operational");
  assert.equal(deriveServiceStatus([{ severity: "P4" }]), "operational");
  assert.equal(deriveServiceStatus([{ severity: "P3" }]), "degraded");
  assert.equal(deriveServiceStatus([{ severity: "P2" }]), "degraded");
  assert.equal(deriveServiceStatus([{ severity: "P2" }, { severity: "P1" }]), "major_outage");
});

test("calculateMttr averages only resolved incidents with numeric durations", () => {
  assert.equal(calculateMttr([]), 0);
  assert.equal(
    calculateMttr([
      { status: "Resolved", durationMinutes: 30 },
      { status: "Resolved", durationMinutes: 60 },
      { status: "Investigating", durationMinutes: null },
      { status: "Resolved", durationMinutes: 90 },
    ]),
    60
  );
});

test("formatDuration formats minutes cleanly", () => {
  assert.equal(formatDuration(null), "Ongoing");
  assert.equal(formatDuration(18), "18m");
  assert.equal(formatDuration(60), "1h");
  assert.equal(formatDuration(95), "1h 35m");
  assert.equal(formatDuration(1500), "1d 1h");
});

test("validateResolutionPayload enforces root cause and mitigation before closing", () => {
  assert.equal(validateResolutionPayload({ rootCause: "", mitigation: "" }).length, 2);
  assert.equal(validateResolutionPayload({ rootCause: "short", mitigation: "Rolled back deploy v1.2" }).length, 1);
  assert.equal(
    validateResolutionPayload({
      rootCause: "Connection pool exhausted by unchunked cron query.",
      mitigation: "Paused cron job and increased pool headroom.",
    }).length,
    0
  );
});

test("generatePostmortemMarkdown outputs structured blameless Markdown report", () => {
  const md = generatePostmortemMarkdown(
    {
      code: "INC-1099",
      title: "Database pool saturation",
      severity: "P2",
      status: "Resolved",
      service: { name: "postgres-primary", environment: "prod" },
      startedAt: "2026-12-01T10:00:00.000Z",
      identifiedAt: "2026-12-01T10:15:00.000Z",
      resolvedAt: "2026-12-01T10:45:00.000Z",
      durationMinutes: 45,
      assignee: "Priyanka S V",
      impactSummary: "Checkout latency spiked to 5s.",
      rootCause: "Missing index caused full table scan.",
      mitigation: "Added concurrent index.",
      timeline: [
        {
          type: "status_change",
          authorName: "Priyanka S V",
          message: "Opened INC-1099.",
          createdAt: "2026-12-01T10:00:00.000Z",
        },
      ],
      checklistProgress: [
        { text: "Verify pg_stat_activity", completed: true },
        { text: "Update alert threshold", completed: false },
      ],
    },
    [
      {
        title: "Add query plan check to CI",
        owner: "Priyanka S V",
        priority: "High",
        status: "Open",
        dueDate: "2026-12-10T00:00:00.000Z",
      },
    ]
  );

  assert.match(md, /# Postmortem: INC-1099/);
  assert.match(md, /postgres-primary/);
  assert.match(md, /Met \(<= 2h\)/);
  assert.match(md, /- \[x\] Verify pg_stat_activity/);
  assert.match(md, /- \[ \] Update alert threshold/);
  assert.match(md, /Add query plan check to CI/);
});
