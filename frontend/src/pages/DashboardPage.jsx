import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import { api } from "../api/client";
import { MetricCard } from "../components/MetricCard";
import { SeverityBreakdown, WeeklyTrendChart } from "../components/Charts";
import { IncidentStatusBadge, ServiceHealthBadge, SeverityBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/EmptyState";
import { formatDuration, formatRelativeTime } from "../utils/format";

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getDashboard();
      setData(res.data);
    } catch (err) {
      setError(err.message || "Failed to load dashboard telemetry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <div>
        <div className="page-header">
          <div>
            <div className="skeleton" style={{ width: 220, height: 28, marginBottom: 8 }} />
            <div className="skeleton" style={{ width: 320, height: 16 }} />
          </div>
        </div>
        <div className="grid-kpi">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="skeleton" style={{ height: 112 }} />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="card card-body">
        <div className="form-error">{error}</div>
        <button type="button" className="btn btn-primary" onClick={load}>
          <RefreshCw size={15} /> Retry
        </button>
      </div>
    );
  }

  const summary = data.summary;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reliability Overview</h1>
          <p className="page-subtitle">
            Live MTTR, SLA compliance, and active incident metrics aggregated from MongoDB.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>
          <Link to="/incidents" className="btn btn-primary">
            View Incidents <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      <div className="grid-kpi">
        <MetricCard
          label="Active Incidents"
          value={summary.activeCount}
          hint={`${summary.activeCritical} high-severity (P1/P2)`}
          icon={AlertTriangle}
          accent={summary.activeCritical > 0 ? "#dc2626" : "#16a34a"}
        />
        <MetricCard
          label="Mean Time To Resolve"
          value={formatDuration(summary.avgMttrMinutes)}
          hint={`Across ${summary.resolvedCount} resolved incidents`}
          icon={Clock}
          accent="#2563eb"
        />
        <MetricCard
          label="SLA Target Attainment"
          value={`${summary.slaCompliancePct}%`}
          hint="Resolved within severity response SLA"
          icon={ShieldCheck}
          accent="#16a34a"
        />
        <MetricCard
          label="Services Operational"
          value={`${summary.serviceHealth.operational}/${summary.totalServices}`}
          hint={`${summary.openActionItems} open follow-up action items`}
          icon={Server}
          accent="#8b5cf6"
        />
      </div>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Incident Trend (Last 6 Weeks)</h2>
            <span className="badge badge-neutral mono">{summary.totalIncidents} total</span>
          </div>
          <div className="card-body">
            <WeeklyTrendChart data={data.weeklyTrend} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Severity Breakdown &amp; Avg MTTR</h2>
            <span className="badge badge-neutral">P1 – P4</span>
          </div>
          <div className="card-body">
            <SeverityBreakdown data={data.bySeverity} />
            <div
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: "1px solid var(--border)",
                display: "flex",
                justifyContent: "space-between",
                fontSize: 12.5,
                color: "var(--text-muted)",
              }}
            >
              <span>Total P1/P2 downtime recorded</span>
              <span className="mono" style={{ color: "var(--text)", fontWeight: 600 }}>
                {formatDuration(summary.totalDowntimeMinutes)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid-detail">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Active Incidents Queue</h2>
            <Link to="/incidents" style={{ fontSize: 12, color: "var(--brand)", fontWeight: 600 }}>
              Open full list
            </Link>
          </div>
          {data.recentActive.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="All systems operational"
              description="There are zero active incidents right now."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Severity</th>
                    <th>Service</th>
                    <th>Status</th>
                    <th>Opened</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentActive.map((inc) => (
                    <tr key={inc._id}>
                      <td>
                        <Link to={`/incidents/${inc._id}`} className="row-link">
                          <span className="mono" style={{ color: "var(--brand)", marginRight: 7 }}>
                            {inc.code}
                          </span>
                          {inc.title}
                        </Link>
                      </td>
                      <td>
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {inc.service?.name || "—"}
                      </td>
                      <td>
                        <IncidentStatusBadge status={inc.status} />
                      </td>
                      <td style={{ color: "var(--text-muted)", fontSize: 12 }}>
                        {formatRelativeTime(inc.startedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Most Affected Services</h2>
            <Link to="/services" style={{ fontSize: 12, color: "var(--brand)", fontWeight: 600 }}>
              Catalog
            </Link>
          </div>
          <div className="card-body">
            {data.topServices.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>No service data yet.</p>
            ) : (
              data.topServices.map((svc) => (
                <div
                  key={svc._id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 0",
                    borderBottom: "1px solid var(--border)",
                    gap: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="mono" style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {svc.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {svc.incidentCount} incident(s) · {formatDuration(svc.downtimeMinutes)} logged
                    </div>
                  </div>
                  <ServiceHealthBadge status={svc.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
