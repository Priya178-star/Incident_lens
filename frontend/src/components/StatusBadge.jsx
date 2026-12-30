export function SeverityBadge({ severity }) {
  const cls = {
    P1: "badge-p1",
    P2: "badge-p2",
    P3: "badge-p3",
    P4: "badge-p4",
  }[severity] || "badge-neutral";

  return <span className={`badge mono ${cls}`}>{severity}</span>;
}

export function IncidentStatusBadge({ status }) {
  const map = {
    Investigating: { cls: "badge-danger", dot: true },
    Identified: { cls: "badge-warn", dot: true },
    Monitoring: { cls: "badge-brand", dot: true },
    Resolved: { cls: "badge-ok", dot: true },
  };
  const cfg = map[status] || { cls: "badge-neutral", dot: false };
  return (
    <span className={`badge ${cfg.cls}`}>
      {cfg.dot && <span className="status-dot" />}
      {status}
    </span>
  );
}

export function ServiceHealthBadge({ status }) {
  const map = {
    operational: { label: "Operational", cls: "badge-ok" },
    degraded: { label: "Degraded", cls: "badge-warn" },
    major_outage: { label: "Major Outage", cls: "badge-danger" },
  };
  const cfg = map[status] || { label: status || "Unknown", cls: "badge-neutral" };
  return (
    <span className={`badge ${cfg.cls}`}>
      <span className="status-dot" />
      {cfg.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cls = {
    High: "badge-p1",
    Medium: "badge-warn",
    Low: "badge-p4",
  }[priority] || "badge-neutral";
  return <span className={`badge ${cls}`}>{priority}</span>;
}

export function ActionStatusBadge({ status }) {
  const cls = {
    Open: "badge-neutral",
    "In Progress": "badge-brand",
    Done: "badge-ok",
  }[status] || "badge-neutral";
  return <span className={`badge ${cls}`}>{status}</span>;
}
