import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Plus, Search } from "lucide-react";
import { api } from "../api/client";
import { IncidentStatusBadge, SeverityBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { formatDuration, formatRelativeTime } from "../utils/format";

export function IncidentsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [runbooks, setRunbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: "", status: "", severity: "" });

  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    severity: "P2",
    service: "",
    runbook: "",
    assignee: user?.name || "",
    summary: "",
    impactSummary: "",
    tagsText: "",
  });

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getIncidents(filters);
      setIncidents(res.data);
    } catch (err) {
      addToast(err.message || "Failed to load incidents.", "error");
    } finally {
      setLoading(false);
    }
  }, [filters, addToast]);

  useEffect(() => {
    const timer = setTimeout(loadIncidents, 160);
    return () => clearTimeout(timer);
  }, [loadIncidents]);

  useEffect(() => {
    Promise.all([api.getServices(), api.getRunbooks()])
      .then(([svcRes, rbRes]) => {
        setServices(svcRes.data);
        setRunbooks(rbRes.data);
        if (svcRes.data[0]) {
          setForm((prev) => ({ ...prev, service: prev.service || svcRes.data[0]._id }));
        }
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);

    try {
      const tags = form.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await api.createIncident({
        title: form.title,
        severity: form.severity,
        service: form.service,
        runbook: form.runbook || null,
        assignee: form.assignee,
        summary: form.summary,
        impactSummary: form.impactSummary,
        tags,
      });

      addToast(`Opened ${res.data.code}.`, "success");
      setCreateOpen(false);
      navigate(`/incidents/${res.data._id}`);
    } catch (err) {
      setFormError(err.message || "Could not create incident.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">
            Track outages, run triage checklists, and transition incidents through resolution.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setFormError("");
            setCreateOpen(true);
          }}
        >
          <Plus size={16} /> Declare Incident
        </button>
      </div>

      <div className="card">
        <div className="card-body" style={{ paddingBottom: 4 }}>
          <div className="toolbar">
            <div className="search-box">
              <Search size={15} />
              <input
                className="input"
                placeholder="Search by code (INC-1007), title, assignee, or tag..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
            </div>
            <select
              className="select"
              style={{ width: 160 }}
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">All statuses</option>
              <option value="Investigating">Investigating</option>
              <option value="Identified">Identified</option>
              <option value="Monitoring">Monitoring</option>
              <option value="Resolved">Resolved</option>
            </select>
            <select
              className="select"
              style={{ width: 140 }}
              value={filters.severity}
              onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
            >
              <option value="">All severities</option>
              <option value="P1">P1 — Critical</option>
              <option value="P2">P2 — High</option>
              <option value="P3">P3 — Medium</option>
              <option value="P4">P4 — Low</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="card-body">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton" style={{ height: 42, marginBottom: 8 }} />
            ))}
          </div>
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No matching incidents"
            description="Try adjusting your filters or declare a new incident."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
                <Plus size={15} /> Declare Incident
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Incident</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Service</th>
                  <th>Commander</th>
                  <th>Duration</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((inc) => (
                  <tr key={inc._id}>
                    <td>
                      <Link to={`/incidents/${inc._id}`} className="mono" style={{ color: "var(--brand)", fontWeight: 600 }}>
                        {inc.code}
                      </Link>
                    </td>
                    <td>
                      <Link to={`/incidents/${inc._id}`} className="row-link">
                        {inc.title}
                      </Link>
                      {inc.tags?.length > 0 && (
                        <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                          {inc.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="badge badge-neutral" style={{ fontSize: 10 }}>
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td>
                      <IncidentStatusBadge status={inc.status} />
                    </td>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {inc.service?.name || "—"}
                    </td>
                    <td style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>{inc.assignee}</td>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {inc.status === "Resolved" ? formatDuration(inc.durationMinutes) : "Ongoing"}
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

      <Modal
        open={createOpen}
        title="Declare New Incident"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="create-incident-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Opening..." : "Open Incident"}
            </button>
          </>
        }
      >
        <form id="create-incident-form" onSubmit={handleCreate}>
          {formError && <div className="form-error">{formError}</div>}

          <div className="field">
            <label htmlFor="inc-title">Incident Title *</label>
            <input
              id="inc-title"
              className="input"
              required
              minLength={5}
              placeholder="e.g. Elevated 5xx errors on auth-gateway after deploy"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="inc-severity">Severity *</label>
              <select
                id="inc-severity"
                className="select"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                <option value="P1">P1 — Critical Outage (SLA 30m)</option>
                <option value="P2">P2 — High Degradation (SLA 2h)</option>
                <option value="P3">P3 — Medium Impact (SLA 8h)</option>
                <option value="P4">P4 — Low / Minor (SLA 24h)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="inc-service">Affected Service *</label>
              <select
                id="inc-service"
                className="select"
                required
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
              >
                {services.length === 0 && <option value="">Create a service first</option>}
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name} ({svc.environment})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="inc-runbook">Attach Runbook Checklist</label>
              <select
                id="inc-runbook"
                className="select"
                value={form.runbook}
                onChange={(e) => setForm({ ...form, runbook: e.target.value })}
              >
                <option value="">None</option>
                {runbooks.map((rb) => (
                  <option key={rb._id} value={rb._id}>
                    {rb.title} ({rb.steps?.length || 0} steps)
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="inc-assignee">Incident Commander</label>
              <input
                id="inc-assignee"
                className="input"
                placeholder="Engineer name"
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="inc-summary">Initial Summary</label>
            <textarea
              id="inc-summary"
              className="textarea"
              placeholder="What symptoms or alerts triggered this incident?"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="inc-tags">Tags (comma separated)</label>
            <input
              id="inc-tags"
              className="input"
              placeholder="latency, deploy, postgres"
              value={form.tagsText}
              onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
