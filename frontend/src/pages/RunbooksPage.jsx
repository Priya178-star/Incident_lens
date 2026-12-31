import { useCallback, useEffect, useState } from "react";
import { BookOpen, Clock, Edit2, Plus, Search, Trash2, X } from "lucide-react";
import { CopyCommandButton } from "../components/CopyCommandButton";
import { api } from "../api/client";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../components/Toast";

const CATEGORIES = ["Database", "Kubernetes", "Networking", "Deployment", "Auth/Security", "Other"];

const EMPTY_FORM = {
  title: "",
  category: "Deployment",
  service: "",
  summary: "",
  estimatedMinutes: 15,
  steps: [{ text: "", command: "" }],
};

export function RunbooksPage() {
  const { addToast } = useToast();
  const [runbooks, setRunbooks] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRunbooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getRunbooks({ search, category });
      setRunbooks(res.data);
    } catch (err) {
      addToast(err.message || "Failed to load runbooks.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, category, addToast]);

  useEffect(() => {
    const timer = setTimeout(loadRunbooks, 160);
    return () => clearTimeout(timer);
  }, [loadRunbooks]);

  useEffect(() => {
    api.getServices().then((res) => setServices(res.data)).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, steps: [{ text: "", command: "" }] });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (rb) => {
    setEditingId(rb._id);
    setForm({
      title: rb.title,
      category: rb.category,
      service: rb.service?._id || "",
      summary: rb.summary || "",
      estimatedMinutes: rb.estimatedMinutes || 15,
      steps: rb.steps?.length
        ? rb.steps.map((s) => ({ text: s.text, command: s.command || "" }))
        : [{ text: "", command: "" }],
    });
    setFormError("");
    setModalOpen(true);
  };

  const updateStep = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, [key]: val } : s)),
    }));
  };

  const addStep = () => {
    setForm((prev) => ({ ...prev, steps: [...prev.steps, { text: "", command: "" }] }));
  };

  const removeStep = (idx) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.length > 1 ? prev.steps.filter((_, i) => i !== idx) : prev.steps,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        service: form.service || null,
        estimatedMinutes: Number(form.estimatedMinutes),
        steps: form.steps.map((s, i) => ({ order: i + 1, text: s.text, command: s.command })),
      };
      if (editingId) {
        await api.updateRunbook(editingId, payload);
        addToast("Runbook updated.", "success");
      } else {
        await api.createRunbook(payload);
        addToast("Runbook created.", "success");
      }
      setModalOpen(false);
      loadRunbooks();
    } catch (err) {
      setFormError(err.message || "Could not save runbook.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rb) => {
    if (!window.confirm(`Delete runbook "${rb.title}"?`)) return;
    try {
      await api.deleteRunbook(rb._id);
      addToast("Runbook deleted.", "info");
      loadRunbooks();
    } catch (err) {
      addToast(err.message || "Failed to delete runbook.", "error");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Runbooks Library</h1>
          <p className="page-subtitle">
            Reusable step-by-step recovery playbooks attachable directly to active incidents.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> New Runbook
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            className="input"
            placeholder="Search runbooks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          style={{ width: 170 }}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid-2">
          {[1, 2].map((k) => (
            <div key={k} className="skeleton" style={{ height: 220 }} />
          ))}
        </div>
      ) : runbooks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="No runbooks found"
            description="Create a troubleshooting playbook so on-call engineers move fast under pressure."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                <Plus size={15} /> New Runbook
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid-2">
          {runbooks.map((rb) => (
            <div key={rb._id} className="card card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
                    <span className="badge badge-brand">{rb.category}</span>
                    {rb.service && <span className="badge badge-neutral mono">{rb.service.name}</span>}
                    <span className="badge badge-neutral" style={{ gap: 4 }}>
                      <Clock size={11} /> ~{rb.estimatedMinutes}m
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 15.5 }}>{rb.title}</h3>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    onClick={() => openEdit(rb)}
                    aria-label={`Edit ${rb.title}`}
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    style={{ color: "var(--danger)" }}
                    onClick={() => handleDelete(rb)}
                    aria-label={`Delete ${rb.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {rb.summary && (
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>{rb.summary}</p>
              )}

              <ol style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 8 }}>
                {rb.steps.map((step, i) => (
                  <li key={i} style={{ fontSize: 12.5 }}>
                    <div>{step.text}</div>
                    {step.command && (
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <code className="cmd-snippet">{step.command}</code>
                        <CopyCommandButton command={step.command} size={12} />
                      </div>
                    )}
                  </li>
                ))}
              </ol>

              <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: "auto", paddingTop: 6 }}>
                Maintained by {rb.updatedBy} · {rb.steps.length} step(s)
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingId ? "Edit Runbook" : "Create Runbook Playbook"}
        onClose={() => setModalOpen(false)}
        large
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="runbook-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : editingId ? "Save Changes" : "Create Runbook"}
            </button>
          </>
        }
      >
        <form id="runbook-form" onSubmit={handleSubmit}>
          {formError && <div className="form-error">{formError}</div>}

          <div className="field">
            <label htmlFor="rb-title">Playbook Title *</label>
            <input
              id="rb-title"
              className="input"
              required
              minLength={3}
              placeholder="e.g. Redis Cache Eviction Spike Recovery"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="rb-cat">Category</label>
              <select
                id="rb-cat"
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rb-svc">Linked Service (optional)</label>
              <select
                id="rb-svc"
                className="select"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
              >
                <option value="">General / All services</option>
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="rb-min">Estimated Time (minutes)</label>
              <input
                id="rb-min"
                type="number"
                min={1}
                max={480}
                className="input"
                value={form.estimatedMinutes}
                onChange={(e) => setForm({ ...form, estimatedMinutes: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="rb-summary">Short Summary</label>
              <input
                id="rb-summary"
                className="input"
                placeholder="When should engineers run this playbook?"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <label style={{ margin: 0 }}>Checklist Steps *</label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addStep}>
                <Plus size={13} /> Add step
              </button>
            </div>
            {form.steps.map((step, idx) => (
              <div
                key={idx}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 8,
                  background: "var(--surface-muted)",
                }}
              >
                <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                  <input
                    className="input"
                    required
                    minLength={3}
                    placeholder={`Step ${idx + 1} instruction`}
                    value={step.text}
                    onChange={(e) => updateStep(idx, "text", e.target.value)}
                  />
                  {form.steps.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => removeStep(idx)}
                      aria-label="Remove step"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
                <input
                  className="input mono"
                  style={{ fontSize: 12 }}
                  placeholder="Optional CLI command (e.g. kubectl get pods -n prod)"
                  value={step.command}
                  onChange={(e) => updateStep(idx, "command", e.target.value)}
                />
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </div>
  );
}
