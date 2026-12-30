import { useCallback, useEffect, useState } from "react";
import { Edit2, ExternalLink, Plus, Search, Server, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { ServiceHealthBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../components/Toast";
import { formatDuration } from "../utils/format";

const EMPTY_FORM = {
  name: "",
  team: "",
  owner: "",
  environment: "prod",
  tier: "tier-1",
  slaTargetPct: 99.9,
  repoUrl: "",
  description: "",
};

export function ServicesPage() {
  const { addToast } = useToast();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [envFilter, setEnvFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getServices({ search, environment: envFilter });
      setServices(res.data);
    } catch (err) {
      addToast(err.message || "Failed to load services.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, envFilter, addToast]);

  useEffect(() => {
    const timer = setTimeout(loadServices, 160);
    return () => clearTimeout(timer);
  }, [loadServices]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (svc) => {
    setEditingId(svc._id);
    setForm({
      name: svc.name,
      team: svc.team,
      owner: svc.owner,
      environment: svc.environment,
      tier: svc.tier,
      slaTargetPct: svc.slaTargetPct,
      repoUrl: svc.repoUrl || "",
      description: svc.description || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const payload = { ...form, slaTargetPct: Number(form.slaTargetPct) };
      if (editingId) {
        await api.updateService(editingId, payload);
        addToast("Service updated.", "success");
      } else {
        await api.createService(payload);
        addToast("Service added to catalog.", "success");
      }
      setModalOpen(false);
      loadServices();
    } catch (err) {
      setFormError(err.message || "Could not save service.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (svc) => {
    if (!window.confirm(`Delete service "${svc.name}"?`)) return;
    try {
      await api.deleteService(svc._id);
      addToast(`Deleted ${svc.name}.`, "info");
      loadServices();
    } catch (err) {
      addToast(err.message || "Service could not be deleted.", "error");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Service Catalog</h1>
          <p className="page-subtitle">
            Clear ownership, SLA targets, and automatic live health derived from active incidents.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Register Service
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            className="input"
            placeholder="Search by service name, team, or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          style={{ width: 150 }}
          value={envFilter}
          onChange={(e) => setEnvFilter(e.target.value)}
        >
          <option value="">All envs</option>
          <option value="prod">prod</option>
          <option value="staging">staging</option>
          <option value="dev">dev</option>
        </select>
      </div>

      {loading ? (
        <div className="grid-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="skeleton" style={{ height: 190 }} />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Server}
            title="No services registered"
            description="Register your microservices to track ownership, SLAs, and incidents."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                <Plus size={15} /> Register Service
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid-3">
          {services.map((svc) => (
            <div key={svc._id} className="card card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: 15 }}>
                    {svc.name}
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
                    <span className="badge badge-neutral mono">{svc.environment}</span>
                    <span className="badge badge-brand mono">{svc.tier}</span>
                  </div>
                </div>
                <ServiceHealthBadge status={svc.status} />
              </div>

              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)", minHeight: 36 }}>
                {svc.description || "No service description added yet."}
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  padding: 10,
                  background: "var(--surface-muted)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ color: "var(--text-muted)" }}>Owner</div>
                  <div style={{ fontWeight: 600 }}>{svc.owner}</div>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)" }}>Team</div>
                  <div style={{ fontWeight: 600 }}>{svc.team}</div>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)" }}>30d Uptime</div>
                  <div className="mono" style={{ fontWeight: 600 }}>
                    {svc.metrics?.uptime30dPct ?? 100}%
                    <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                      {" "}
                      / {svc.slaTargetPct}%
                    </span>
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--text-muted)" }}>Incidents</div>
                  <div className="mono" style={{ fontWeight: 600 }}>
                    {svc.metrics?.totalIncidents ?? 0} total ·{" "}
                    {formatDuration(svc.metrics?.downtime30dMinutes ?? 0)}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto" }}>
                {svc.repoUrl ? (
                  <a
                    href={svc.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: 12, color: "var(--brand)", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    Repository <ExternalLink size={12} />
                  </a>
                ) : (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>No repo linked</span>
                )}
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    onClick={() => openEdit(svc)}
                    aria-label={`Edit ${svc.name}`}
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    style={{ color: "var(--danger)" }}
                    onClick={() => handleDelete(svc)}
                    aria-label={`Delete ${svc.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingId ? "Edit Service" : "Register Service"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="service-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : editingId ? "Save Changes" : "Create Service"}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSubmit}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="field">
            <label htmlFor="svc-name">Service Name *</label>
            <input
              id="svc-name"
              className="input mono"
              required
              minLength={2}
              placeholder="payment-gateway"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="svc-team">Owning Team *</label>
              <input
                id="svc-team"
                className="input"
                required
                placeholder="Payments"
                value={form.team}
                onChange={(e) => setForm({ ...form, team: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="svc-owner">Primary Owner *</label>
              <input
                id="svc-owner"
                className="input"
                required
                placeholder="Priyanka S V"
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
              />
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="svc-env">Environment</label>
              <select
                id="svc-env"
                className="select"
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
              >
                <option value="prod">prod</option>
                <option value="staging">staging</option>
                <option value="dev">dev</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="svc-tier">Criticality Tier</label>
              <select
                id="svc-tier"
                className="select"
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value })}
              >
                <option value="tier-0">tier-0 (Mission Critical)</option>
                <option value="tier-1">tier-1 (Core)</option>
                <option value="tier-2">tier-2 (Supporting)</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="svc-sla">SLA Target (%)</label>
              <input
                id="svc-sla"
                type="number"
                step="0.01"
                min="90"
                max="99.999"
                className="input"
                value={form.slaTargetPct}
                onChange={(e) => setForm({ ...form, slaTargetPct: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="svc-repo">Repository URL</label>
              <input
                id="svc-repo"
                type="url"
                className="input"
                placeholder="https://github.com/org/service"
                value={form.repoUrl}
                onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="svc-desc">Description</label>
            <textarea
              id="svc-desc"
              className="textarea"
              placeholder="What does this service handle?"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
