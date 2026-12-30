const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Service = require("../models/Service");
const Runbook = require("../models/Runbook");
const Incident = require("../models/Incident");
const ActionItem = require("../models/ActionItem");
const { Counter } = require("../models/Counter");
const { syncServiceHealth } = require("./serviceSync");

const DEMO_EMAIL = "demo@incidentlens.dev";

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function daysAgo(days, extraHours = 0) {
  return new Date(Date.now() - (days * 24 + extraHours) * 60 * 60 * 1000);
}

/**
 * Seeds realistic DevOps demo data into MongoDB.
 * - reset: true  -> wipes demo collections and inserts a fresh dataset (CLI seed)
 * - reset: false -> safe startup check; only seeds if the DB has no services yet
 */
async function seedDatabase({ reset = false } = {}) {
  const existingServices = await Service.countDocuments();
  const existingDemoUser = await User.findOne({ email: DEMO_EMAIL }).select("_id").lean();

  if (!reset && existingServices > 0 && existingDemoUser) {
    return { skipped: true };
  }

  // Ensure demo engineer user exists
  const passwordHash = await bcrypt.hash("DemoPass@123", 10);
  const demoUser = await User.findOneAndUpdate(
    { email: DEMO_EMAIL },
    {
      name: "Priyanka S V (Demo)",
      email: DEMO_EMAIL,
      passwordHash,
      role: "engineer",
      team: "Platform Reliability",
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (!reset && existingServices > 0) {
    return { skipped: false, demoUserCreated: true };
  }

  if (reset) {
    await Promise.all([
      ActionItem.deleteMany({}),
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      Service.deleteMany({}),
    ]);
  }

  const services = await Service.insertMany([
    {
      name: "auth-gateway",
      slug: "auth-gateway",
      team: "Identity & Security",
      owner: "Ananya Rao",
      environment: "prod",
      tier: "tier-0",
      slaTargetPct: 99.99,
      repoUrl: "https://github.com/example-org/auth-gateway",
      description: "Edge OAuth2/JWT verification gateway handling all incoming API traffic.",
    },
    {
      name: "billing-api",
      slug: "billing-api",
      team: "Payments",
      owner: "Karthik Nair",
      environment: "prod",
      tier: "tier-0",
      slaTargetPct: 99.95,
      repoUrl: "https://github.com/example-org/billing-api",
      description: "Subscription metering, invoice generation, and payment webhook processor.",
    },
    {
      name: "k8s-scheduler",
      slug: "k8s-scheduler",
      team: "Infra Platform",
      owner: "Rohan Mehta",
      environment: "prod",
      tier: "tier-1",
      slaTargetPct: 99.9,
      repoUrl: "https://github.com/example-org/k8s-scheduler",
      description: "Autoscaling controller and workload placement service across EKS clusters.",
    },
    {
      name: "postgres-primary",
      slug: "postgres-primary",
      team: "Data Platform",
      owner: "Meera Krishnan",
      environment: "prod",
      tier: "tier-0",
      slaTargetPct: 99.99,
      repoUrl: "https://github.com/example-org/db-ops",
      description: "Primary transactional PostgreSQL cluster with PgBouncer connection pooling.",
    },
    {
      name: "notification-worker",
      slug: "notification-worker",
      team: "Core Messaging",
      owner: "Dev Patel",
      environment: "prod",
      tier: "tier-2",
      slaTargetPct: 99.5,
      repoUrl: "https://github.com/example-org/notification-worker",
      description: "Async queue consumer dispatching email, Slack, and webhook alert payloads.",
    },
    {
      name: "edge-cdn-proxy",
      slug: "edge-cdn-proxy",
      team: "Infra Platform",
      owner: "Rohan Mehta",
      environment: "staging",
      tier: "tier-2",
      slaTargetPct: 99.5,
      repoUrl: "https://github.com/example-org/edge-cdn-proxy",
      description: "Staging reverse proxy and TLS termination layer for canary verification.",
    },
  ]);

  const bySlug = Object.fromEntries(services.map((s) => [s.slug, s]));

  const runbooks = await Runbook.insertMany([
    {
      title: "High API Latency / 5xx Surge Triage",
      category: "Deployment",
      service: bySlug["auth-gateway"]._id,
      summary: "First-response checklist when p95 latency exceeds 800ms or 5xx error rate spikes above 2%.",
      estimatedMinutes: 15,
      updatedBy: "Ananya Rao",
      steps: [
        { order: 1, text: "Verify recent deployments within the last 2 hours.", command: "kubectl rollout history deployment/auth-gateway -n prod" },
        { order: 2, text: "Compare CPU/memory throttling against baseline limits.", command: "kubectl top pods -n prod -l app=auth-gateway" },
        { order: 3, text: "Inspect upstream timeout logs and error codes.", command: "kubectl logs -n prod -l app=auth-gateway --tail=100" },
        { order: 4, text: "Roll back canary/latest revision if errors correlate with deploy.", command: "kubectl rollout undo deployment/auth-gateway -n prod" },
      ],
    },
    {
      title: "PostgreSQL Connection Pool Exhaustion",
      category: "Database",
      service: bySlug["postgres-primary"]._id,
      summary: "Recover safely when PgBouncer reports waiting clients or APIs throw connection timeout errors.",
      estimatedMinutes: 20,
      updatedBy: "Meera Krishnan",
      steps: [
        { order: 1, text: "Check active vs idle-in-transaction connections.", command: "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;" },
        { order: 2, text: "Inspect PgBouncer pool saturation and wait queue.", command: "psql -p 6432 pgbouncer -c 'SHOW POOLS;'" },
        { order: 3, text: "Terminate runaway queries older than 5 minutes after confirmation.", command: "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'idle in transaction';" },
        { order: 4, text: "Scale back misbehaving cron/worker replicas if pool stays saturated.", command: "kubectl scale deployment/billing-worker --replicas=2 -n prod" },
      ],
    },
    {
      title: "Kubernetes Node Pressure & Pod Evictions",
      category: "Kubernetes",
      service: bySlug["k8s-scheduler"]._id,
      summary: "Mitigate DiskPressure or MemoryPressure events causing cascading pod restarts.",
      estimatedMinutes: 25,
      updatedBy: "Rohan Mehta",
      steps: [
        { order: 1, text: "List nodes reporting MemoryPressure or DiskPressure conditions.", command: "kubectl get nodes -o wide" },
        { order: 2, text: "Cordon affected node to prevent new scheduling.", command: "kubectl cordon <node-name>" },
        { order: 3, text: "Check evicted pods and namespace resource quotas.", command: "kubectl get events -A --field-selector reason=Evicted" },
        { order: 4, text: "Confirm cluster autoscaler provisioned replacement capacity.", command: "kubectl logs -n kube-system deployment/cluster-autoscaler --tail=50" },
      ],
    },
    {
      title: "Webhook Queue Backlog Recovery",
      category: "Networking",
      service: bySlug["notification-worker"]._id,
      summary: "Clear delayed webhook deliveries without dropping or duplicating customer notifications.",
      estimatedMinutes: 15,
      updatedBy: "Dev Patel",
      steps: [
        { order: 1, text: "Check queue depth and dead-letter queue count.", command: "redis-cli LLEN notifications:pending" },
        { order: 2, text: "Verify downstream SMTP/Slack endpoint latency.", command: "curl -s -o /dev/null -w '%{http_code} %{time_total}s' https://status.slack.com/api/v2.0.0/current" },
        { order: 3, text: "Temporarily raise worker concurrency to drain backlog.", command: "kubectl scale deployment/notification-worker --replicas=8 -n prod" },
      ],
    },
  ]);

  const [rbLatency, rbPostgres, rbK8s, rbQueue] = runbooks;

  const incidents = await Incident.insertMany([
    {
      code: "INC-1001",
      title: "Auth gateway 502 spike after JWT key rotation",
      severity: "P1",
      status: "Resolved",
      service: bySlug["auth-gateway"]._id,
      runbook: rbLatency._id,
      assignee: "Ananya Rao",
      summary: "Cache TTL mismatch during signing key rotation caused 18% of requests to fail signature validation.",
      impactSummary: "Approximately 18% of authenticated API requests returned HTTP 401/502 for 22 minutes.",
      rootCause: "New JWKS public key was published with a 30-minute edge cache header instead of a dual-key overlap window.",
      mitigation: "Restored previous signing key alongside new key, purged edge JWKS cache, and reduced cache TTL to 60 seconds.",
      tags: ["jwt", "security", "rollout"],
      startedAt: daysAgo(33, 4),
      identifiedAt: daysAgo(33, 3.85),
      resolvedAt: daysAgo(33, 3.63),
      durationMinutes: 22,
      createdBy: demoUser._id,
      checklistProgress: rbLatency.steps.map((s) => ({
        text: s.text,
        command: s.command,
        completed: true,
        completedAt: daysAgo(33, 3.7),
        completedBy: "Ananya Rao",
      })),
      timeline: [
        { type: "status_change", message: "Incident INC-1001 opened with severity P1 on auth-gateway.", authorName: "Ananya Rao", createdAt: daysAgo(33, 4) },
        { type: "investigation", message: "Logs show kid mismatch errors immediately following key rotation job.", authorName: "Ananya Rao", createdAt: daysAgo(33, 3.85) },
        { type: "mitigation", message: "Enabled dual-key JWKS response and invalidated CDN edge cache.", authorName: "Rohan Mehta", createdAt: daysAgo(33, 3.72) },
        { type: "status_change", message: "Status changed: Monitoring -> Resolved. Error rate returned to 0.04%.", authorName: "Ananya Rao", createdAt: daysAgo(33, 3.63) },
      ],
    },
    {
      code: "INC-1002",
      title: "PgBouncer wait queue spike during billing batch run",
      severity: "P2",
      status: "Resolved",
      service: bySlug["postgres-primary"]._id,
      runbook: rbPostgres._id,
      assignee: "Meera Krishnan",
      summary: "Monthly invoice aggregation cron held open transactions and saturated the connection pool.",
      impactSummary: "Checkout and invoice downloads experienced 4-9 second latency spikes across US/EU regions.",
      rootCause: "Batch billing job opened a single long-lived transaction across 50k accounts without chunking.",
      mitigation: "Paused the batch job, terminated idle-in-transaction sessions, and switched the job to read replica in batches of 500.",
      tags: ["postgres", "pool", "cron"],
      startedAt: daysAgo(27, 2),
      identifiedAt: daysAgo(27, 1.7),
      resolvedAt: daysAgo(27, 0.9),
      durationMinutes: 66,
      createdBy: demoUser._id,
      checklistProgress: rbPostgres.steps.map((s) => ({
        text: s.text,
        command: s.command,
        completed: true,
        completedAt: daysAgo(27, 1.1),
        completedBy: "Meera Krishnan",
      })),
      timeline: [
        { type: "status_change", message: "Incident INC-1002 opened with severity P2 on postgres-primary.", authorName: "Meera Krishnan", createdAt: daysAgo(27, 2) },
        { type: "investigation", message: "PgBouncer SHOW POOLS revealed 142 waiting clients on primary pool.", authorName: "Meera Krishnan", createdAt: daysAgo(27, 1.7) },
        { type: "mitigation", message: "Scaled billing-worker to 2 replicas and terminated stuck transactions.", authorName: "Karthik Nair", createdAt: daysAgo(27, 1.2) },
        { type: "status_change", message: "Status changed: Monitoring -> Resolved. Pool wait time back to < 5ms.", authorName: "Meera Krishnan", createdAt: daysAgo(27, 0.9) },
      ],
    },
    {
      code: "INC-1003",
      title: "Delayed Slack & email alert delivery backlog",
      severity: "P3",
      status: "Resolved",
      service: bySlug["notification-worker"]._id,
      runbook: rbQueue._id,
      assignee: "Dev Patel",
      summary: "Transient DNS timeouts slowed webhook dispatch and pushed queue depth past 12,000 jobs.",
      impactSummary: "Non-critical alert emails and Slack notifications were delayed by up to 28 minutes.",
      rootCause: "CoreDNS node-local cache hit an upstream resolver timeout, causing exponential retry storms.",
      mitigation: "Scaled notification-worker replicas from 2 to 8 and drained the Redis queue without message loss.",
      tags: ["redis", "queue", "dns"],
      startedAt: daysAgo(21, 5),
      identifiedAt: daysAgo(21, 4.6),
      resolvedAt: daysAgo(21, 4.1),
      durationMinutes: 54,
      createdBy: demoUser._id,
      checklistProgress: rbQueue.steps.map((s) => ({
        text: s.text,
        command: s.command,
        completed: true,
        completedAt: daysAgo(21, 4.2),
        completedBy: "Dev Patel",
      })),
      timeline: [
        { type: "status_change", message: "Incident INC-1003 opened with severity P3 on notification-worker.", authorName: "Dev Patel", createdAt: daysAgo(21, 5) },
        { type: "mitigation", message: "Raised worker replica count to 8; backlog dropping ~1,800 jobs/min.", authorName: "Dev Patel", createdAt: daysAgo(21, 4.4) },
        { type: "status_change", message: "Status changed: Monitoring -> Resolved. Queue depth back below 20.", authorName: "Dev Patel", createdAt: daysAgo(21, 4.1) },
      ],
    },
    {
      code: "INC-1004",
      title: "Pod evictions on ap-south-1b worker node group",
      severity: "P2",
      status: "Resolved",
      service: bySlug["k8s-scheduler"]._id,
      runbook: rbK8s._id,
      assignee: "Rohan Mehta",
      summary: "Unbounded container stdout logs filled root EBS volumes and triggered kubelet DiskPressure.",
      impactSummary: "Three worker nodes cordoned themselves, causing 14 stateless pods to reschedule.",
      rootCause: "Debug log level was accidentally left enabled on an analytics sidecar without log rotation limits.",
      mitigation: "Disabled verbose logging, rotated disk logs, cordoned affected node, and expanded autoscaler headroom.",
      tags: ["kubernetes", "disk", "autoscaling"],
      startedAt: daysAgo(15, 6),
      identifiedAt: daysAgo(15, 5.5),
      resolvedAt: daysAgo(15, 4.6),
      durationMinutes: 84,
      createdBy: demoUser._id,
      checklistProgress: rbK8s.steps.map((s) => ({
        text: s.text,
        command: s.command,
        completed: true,
        completedAt: daysAgo(15, 4.8),
        completedBy: "Rohan Mehta",
      })),
      timeline: [
        { type: "status_change", message: "Incident INC-1004 opened with severity P2 on k8s-scheduler.", authorName: "Rohan Mehta", createdAt: daysAgo(15, 6) },
        { type: "investigation", message: "Identified analytics sidecar writing 4.2GB/hr to node ephemeral storage.", authorName: "Rohan Mehta", createdAt: daysAgo(15, 5.5) },
        { type: "status_change", message: "Status changed: Monitoring -> Resolved. Nodes healthy and pods steady.", authorName: "Rohan Mehta", createdAt: daysAgo(15, 4.6) },
      ],
    },
    {
      code: "INC-1005",
      title: "Invoice PDF webhook signature mismatch in billing-api",
      severity: "P3",
      status: "Resolved",
      service: bySlug["billing-api"]._id,
      runbook: null,
      assignee: "Karthik Nair",
      summary: "Raw body middleware order change broke HMAC verification for incoming payment webhooks.",
      impactSummary: "Webhook retries queued for 35 minutes; no payments were lost and all events replayed cleanly.",
      rootCause: "Global express.json() parser ran ahead of the webhook route's raw buffer parser in release v3.14.2.",
      mitigation: "Moved webhook route registration above global JSON middleware and replayed failed webhook events.",
      tags: ["webhooks", "express", "billing"],
      startedAt: daysAgo(10, 3),
      identifiedAt: daysAgo(10, 2.7),
      resolvedAt: daysAgo(10, 2.3),
      durationMinutes: 42,
      createdBy: demoUser._id,
      checklistProgress: [],
      timeline: [
        { type: "status_change", message: "Incident INC-1005 opened with severity P3 on billing-api.", authorName: "Karthik Nair", createdAt: daysAgo(10, 3) },
        { type: "investigation", message: "Confirmed HMAC digest mismatched due to re-serialized JSON whitespace.", authorName: "Karthik Nair", createdAt: daysAgo(10, 2.7) },
        { type: "status_change", message: "Status changed: Monitoring -> Resolved. Replay completed with 0 errors.", authorName: "Karthik Nair", createdAt: daysAgo(10, 2.3) },
      ],
    },
    {
      code: "INC-1006",
      title: "Staging edge TLS certificate auto-renewal warning",
      severity: "P4",
      status: "Resolved",
      service: bySlug["edge-cdn-proxy"]._id,
      runbook: null,
      assignee: "Rohan Mehta",
      summary: "ACME HTTP-01 challenge failed behind updated staging IP allowlist rule.",
      impactSummary: "Zero production impact; staging certificate had 6 days remaining when resolved.",
      rootCause: "Staging firewall update blocked /.well-known/acme-challenge paths.",
      mitigation: "Switched cert-manager solver to DNS-01 and verified automatic staging cert renewal.",
      tags: ["tls", "staging", "firewall"],
      startedAt: daysAgo(6, 1),
      identifiedAt: daysAgo(6, 0.7),
      resolvedAt: daysAgo(6, 0.25),
      durationMinutes: 45,
      createdBy: demoUser._id,
      checklistProgress: [],
      timeline: [
        { type: "status_change", message: "Incident INC-1006 opened with severity P4 on edge-cdn-proxy.", authorName: "Rohan Mehta", createdAt: daysAgo(6, 1) },
        { type: "status_change", message: "Status changed: Monitoring -> Resolved. DNS-01 cert issued cleanly.", authorName: "Rohan Mehta", createdAt: daysAgo(6, 0.25) },
      ],
    },
    {
      code: "INC-1007",
      title: "Elevated p99 checkout latency on billing-api (v3.15.0)",
      severity: "P2",
      status: "Identified",
      service: bySlug["billing-api"]._id,
      runbook: rbLatency._id,
      assignee: "Karthik Nair",
      summary: "Following deploy v3.15.0, p99 latency climbed from 240ms to 1.8s on invoice preview requests.",
      impactSummary: "Checkout succeeds, but ~7% of EU invoice previews take over 1.5 seconds.",
      rootCause: "Missing composite index on tax_rules(region, effective_from) introduced in v3.15.0 migration.",
      mitigation: "Preparing online concurrent index build while keeping canary traffic capped at 25%.",
      tags: ["latency", "deploy", "index"],
      startedAt: hoursAgo(3),
      identifiedAt: hoursAgo(1.5),
      resolvedAt: null,
      durationMinutes: null,
      createdBy: demoUser._id,
      checklistProgress: rbLatency.steps.map((s, idx) => ({
        text: s.text,
        command: s.command,
        completed: idx < 2,
        completedAt: idx < 2 ? hoursAgo(2 - idx * 0.4) : null,
        completedBy: idx < 2 ? "Karthik Nair" : null,
      })),
      timeline: [
        { type: "status_change", message: "Incident INC-1007 opened with severity P2 on billing-api.", authorName: "Karthik Nair", createdAt: hoursAgo(3) },
        { type: "investigation", message: "EXPLAIN ANALYZE highlighted a sequential scan on tax_rules (~180k rows).", authorName: "Meera Krishnan", createdAt: hoursAgo(1.8) },
        { type: "status_change", message: "Status changed: Investigating -> Identified. Preparing CREATE INDEX CONCURRENTLY.", authorName: "Karthik Nair", createdAt: hoursAgo(1.5) },
        { type: "communication", message: "Posted internal update in #incident-war-room with ETA 30m.", authorName: "Priyanka S V (Demo)", createdAt: hoursAgo(0.8) },
      ],
    },
    {
      code: "INC-1008",
      title: "Intermittent webhook retry spikes on notification-worker",
      severity: "P3",
      status: "Investigating",
      service: bySlug["notification-worker"]._id,
      runbook: rbQueue._id,
      assignee: "Priyanka S V (Demo)",
      summary: "Small burst of HTTP 429 rate-limit responses observed from one outbound webhook integration.",
      impactSummary: "Retries succeed within 2-4 minutes; monitoring queue consumer lag.",
      rootCause: "",
      mitigation: "",
      tags: ["webhooks", "rate-limit"],
      startedAt: hoursAgo(1),
      identifiedAt: null,
      resolvedAt: null,
      durationMinutes: null,
      createdBy: demoUser._id,
      checklistProgress: rbQueue.steps.map((s, idx) => ({
        text: s.text,
        command: s.command,
        completed: idx === 0,
        completedAt: idx === 0 ? hoursAgo(0.7) : null,
        completedBy: idx === 0 ? "Priyanka S V (Demo)" : null,
      })),
      timeline: [
        { type: "status_change", message: "Incident INC-1008 opened with severity P3 on notification-worker.", authorName: "Priyanka S V (Demo)", createdAt: hoursAgo(1) },
        { type: "investigation", message: "Checking DLQ metrics and customer webhook endpoint response headers.", authorName: "Priyanka S V (Demo)", createdAt: hoursAgo(0.5) },
      ],
    },
  ]);

  const byCode = Object.fromEntries(incidents.map((i) => [i.code, i]));

  await ActionItem.insertMany([
    {
      title: "Automate dual-key overlap verification in JWT rotation CI job",
      incident: byCode["INC-1001"]._id,
      owner: "Ananya Rao",
      priority: "High",
      status: "Done",
      dueDate: daysAgo(20),
      completedAt: daysAgo(22),
      notes: "Added integration test verifying old + new kid acceptance before cutover.",
    },
    {
      title: "Add PgBouncer pool saturation alert at 75% threshold",
      incident: byCode["INC-1002"]._id,
      owner: "Meera Krishnan",
      priority: "High",
      status: "In Progress",
      dueDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      notes: "Alert rule drafted in Prometheus; validating false-positive rate.",
    },
    {
      title: "Enforce container stdout log rotation across EKS worker groups",
      incident: byCode["INC-1004"]._id,
      owner: "Rohan Mehta",
      priority: "Medium",
      status: "Open",
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      notes: "Configure max-size=50m and max-file=3 in DaemonSet template.",
    },
    {
      title: "Add regression test for raw webhook signature middleware ordering",
      incident: byCode["INC-1005"]._id,
      owner: "Karthik Nair",
      priority: "High",
      status: "Done",
      dueDate: daysAgo(5),
      completedAt: daysAgo(6),
      notes: "Supertest case now validates HMAC header against raw request bytes.",
    },
    {
      title: "Add composite index migration gate to staging load test pipeline",
      incident: byCode["INC-1007"]._id,
      owner: "Karthik Nair",
      priority: "High",
      status: "Open",
      dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      notes: "Flag sequential scans > 50k rows during PR checks.",
    },
    {
      title: "Configure per-tenant backoff limits for outbound webhooks",
      incident: byCode["INC-1008"]._id,
      owner: "Dev Patel",
      priority: "Medium",
      status: "In Progress",
      dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      notes: "Prevent noisy webhook targets from starving shared queue workers.",
    },
  ]);

  await Counter.findByIdAndUpdate("incident", { seq: 1008 }, { upsert: true });
  for (const service of services) {
    await syncServiceHealth(service._id);
  }

  return {
    skipped: false,
    services: services.length,
    runbooks: runbooks.length,
    incidents: incidents.length,
    demoEmail: DEMO_EMAIL,
  };
}

module.exports = { seedDatabase, DEMO_EMAIL };
