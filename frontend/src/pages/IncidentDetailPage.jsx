import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { api } from "../api/client";
import { CopyCommandButton } from "../components/CopyCommandButton";
import {
  ActionStatusBadge,
  IncidentStatusBadge,
  PriorityBadge,
  SeverityBadge,
} from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { ALLOWED_TRANSITIONS, formatDateTime, formatDuration } from "../utils/format";

const WORKFLOW_STEPS = ["Investigating", "Identified", "Monitoring", "Resolved"];

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Timeline composer
  const [timelineType, setTimelineType] = useState("investigation");
  const [timelineMsg, setTimelineMsg] = useState("");
  const [postingTimeline, setPostingTimeline] = useState(false);

  // RCA / Mitigation editor
  const [detailsForm, setDetailsForm] = useState({
    impactSummary: "",
    rootCause: "",
    mitigation: "",
  });
  const [savingDetails, setSavingDetails] = useState(false);

  // Status transition modal
  const [transitionTarget, setTransitionTarget] = useState(null);
  const [transitionNote, setTransitionNote] = useState("");
  const [transitionError, setTransitionError] = useState("");
  const [transitioning, setTransitioning] = useState(false);

  // Action item quick create
  const [actionOpen, setActionOpen] = useState(false);
  const [actionForm, setActionForm] = useState({
    title: "",
    owner: "",
    priority: "High",
    dueDate: "",
  });

  // Postmortem preview modal
  const [pmModal, setPmModal] = useState({ open: false, filename: "", markdown: "" });

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getIncident(id);
      setIncident(res.data);
      setDetailsForm({
        impactSummary: res.data.impactSummary || "",
        rootCause: res.data.rootCause || "",
        mitigation: res.data.mitigation || "",
      });
    } catch (err) {
      setError(err.message || "Incident could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    try {
      const res = await api.updateIncident(id, detailsForm);
      setIncident((prev) => ({ ...prev, ...res.data }));
      addToast("Postmortem notes saved.", "success");
    } catch (err) {
      addToast(err.message || "Failed to save notes.", "error");
    } finally {
      setSavingDetails(false);
    }
  };

  const handleTransition = async (e) => {
    e.preventDefault();
    setTransitionError("");
    setTransitioning(true);
    try {
      const res = await api.transitionIncident(id, {
        status: transitionTarget,
        note: transitionNote,
        rootCause: detailsForm.rootCause,
        mitigation: detailsForm.mitigation,
      });
      setIncident((prev) => ({ ...prev, ...res.data }));
      setTransitionTarget(null);
      setTransitionNote("");
      addToast(`Incident moved to ${transitionTarget}.`, "success");
    } catch (err) {
      setTransitionError(err.message || "Transition rejected.");
    } finally {
      setTransitioning(false);
    }
  };

  const handleAddTimeline = async (e) => {
    e.preventDefault();
    if (!timelineMsg.trim()) return;
    setPostingTimeline(true);
    try {
      const res = await api.addTimelineEntry(id, {
        type: timelineType,
        message: timelineMsg.trim(),
      });
      setIncident((prev) => ({ ...prev, timeline: [...prev.timeline, res.data] }));
      setTimelineMsg("");
      addToast("Timeline update logged.", "success");
    } catch (err) {
      addToast(err.message || "Could not post update.", "error");
    } finally {
      setPostingTimeline(false);
    }
  };

  const handleToggleStep = async (itemId, nextCompleted) => {
    try {
      const res = await api.toggleChecklistItem(id, itemId, nextCompleted);
      setIncident((prev) => ({ ...prev, checklistProgress: res.data }));
    } catch (err) {
      addToast(err.message || "Could not update checklist item.", "error");
    }
  };

  const handleCreateAction = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createActionItem({
        ...actionForm,
        incident: id,
        dueDate: actionForm.dueDate || null,
      });
      setIncident((prev) => ({
        ...prev,
        actionItems: [res.data, ...(prev.actionItems || [])],
      }));
      setActionForm({ title: "", owner: "", priority: "High", dueDate: "" });
      setActionOpen(false);
      addToast("Follow-up action item added.", "success");
    } catch (err) {
      addToast(err.message || "Could not create action item.", "error");
    }
  };

  const handleOpenPostmortem = async () => {
    try {
      const res = await api.getPostmortem(id);
      setPmModal({ open: true, filename: res.data.filename, markdown: res.data.markdown });
    } catch (err) {
      addToast(err.message || "Could not generate postmortem.", "error");
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(pmModal.markdown);
      addToast("Markdown postmortem copied to clipboard.", "success");
    } catch {
      addToast("Clipboard access denied. Use Download .md instead.", "error");
    }
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([pmModal.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = pmModal.filename || "postmortem.md";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete ${incident.code} and its linked action items permanently?`)) {
      return;
    }
    try {
      await api.deleteIncident(id);
      addToast(`${incident.code} deleted.`, "info");
      navigate("/incidents");
    } catch (err) {
      addToast(err.message || "Delete failed.", "error");
    }
  };

  if (loading) {
    return (
      <div className="skeleton" style={{ height: 320 }} />
    );
  }

  if (error || !incident) {
    return (
      <div className="card card-body">
        <div className="form-error">{error || "Incident not found."}</div>
        <Link to="/incidents" className="btn btn-secondary">
          <ArrowLeft size={15} /> Back to incidents
        </Link>
      </div>
    );
  }

  const currentIdx = WORKFLOW_STEPS.indexOf(incident.status);
  const nextOptions = ALLOWED_TRANSITIONS[incident.status] || [];
  const completedSteps = (incident.checklistProgress || []).filter((s) => s.completed).length;

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link
          to="/incidents"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 13 }}
        >
          <ArrowLeft size={14} /> Back to incidents
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
            <span className="mono" style={{ fontWeight: 700, color: "var(--brand)", fontSize: 14 }}>
              {incident.code}
            </span>
            <SeverityBadge severity={incident.severity} />
            <IncidentStatusBadge status={incident.status} />
            <span className="badge badge-neutral mono">
              {incident.service?.name || "Unknown service"}
            </span>
          </div>
          <h1 className="page-title">{incident.title}</h1>
          <p className="page-subtitle">
            Opened {formatDateTime(incident.startedAt)} · Duration:{" "}
            <strong className="mono">
              {incident.status === "Resolved"
                ? formatDuration(incident.durationMinutes)
                : "Ongoing"}
            </strong>{" "}
            · Commander: <strong>{incident.assignee}</strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={handleOpenPostmortem}>
            <FileText size={15} /> Export Postmortem
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDelete}>
            <Trash2 size={15} /> Delete
          </button>
        </div>
      </div>

      {/* Status Stepper + Transition Triggers */}
      <div className="card card-body" style={{ marginBottom: 18 }}>
        <div className="stepper" style={{ marginBottom: 14 }}>
          {WORKFLOW_STEPS.map((step, idx) => {
            const cls = idx < currentIdx || (incident.status === "Resolved" && idx === 3)
              ? "done"
              : idx === currentIdx
              ? "current"
              : "";
            return (
              <div key={step} className={`step-item ${cls}`}>
                {idx < currentIdx || (incident.status === "Resolved" && idx === 3) ? (
                  <Check size={14} />
                ) : (
                  <span className="mono">{idx + 1}.</span>
                )}
                {step}
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12.5, color: "var(--text-muted)", marginRight: 4 }}>
            Move status to:
          </span>
          {nextOptions.map((target) => (
            <button
              key={target}
              type="button"
              className={`btn btn-sm ${target === "Resolved" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                setTransitionError("");
                setTransitionNote("");
                setTransitionTarget(target);
              }}
            >
              {target}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-detail">
        {/* Left Column: Timeline + RCA */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Impact, Root Cause &amp; Mitigation</h2>
              <span className="badge badge-neutral">Required to resolve</span>
            </div>
            <form className="card-body" onSubmit={handleSaveDetails}>
              <div className="field">
                <label htmlFor="detail-impact">Customer / System Impact</label>
                <textarea
                  id="detail-impact"
                  className="textarea"
                  placeholder="Describe affected regions, error rates, or latency impact..."
                  value={detailsForm.impactSummary}
                  onChange={(e) => setDetailsForm({ ...detailsForm, impactSummary: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="detail-rca">Root Cause</label>
                <textarea
                  id="detail-rca"
                  className="textarea"
                  placeholder="Explain the underlying technical cause (blameless)..."
                  value={detailsForm.rootCause}
                  onChange={(e) => setDetailsForm({ ...detailsForm, rootCause: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="detail-mitigation">Mitigation &amp; Recovery</label>
                <textarea
                  id="detail-mitigation"
                  className="textarea"
                  placeholder="What steps restored service health?"
                  value={detailsForm.mitigation}
                  onChange={(e) => setDetailsForm({ ...detailsForm, mitigation: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingDetails}>
                {savingDetails ? "Saving..." : "Save Investigation Notes"}
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Live Incident Timeline</h2>
              <span className="badge badge-neutral mono">{incident.timeline.length} entries</span>
            </div>
            <div className="card-body">
              <form
                onSubmit={handleAddTimeline}
                style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}
              >
                <select
                  className="select"
                  style={{ width: 150 }}
                  value={timelineType}
                  onChange={(e) => setTimelineType(e.target.value)}
                >
                  <option value="investigation">Investigation</option>
                  <option value="mitigation">Mitigation</option>
                  <option value="communication">Communication</option>
                  <option value="note">Note</option>
                </select>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder="Post a timestamped update for the war room..."
                  value={timelineMsg}
                  onChange={(e) => setTimelineMsg(e.target.value)}
                  minLength={3}
                  required
                />
                <button type="submit" className="btn btn-primary" disabled={postingTimeline}>
                  <Send size={14} /> Post
                </button>
              </form>

              <div className="timeline">
                {incident.timeline
                  .slice()
                  .reverse()
                  .map((entry, i) => (
                    <div key={entry._id || i} className="timeline-entry">
                      <span className={`timeline-dot ${entry.type}`} />
                      <div className="timeline-meta">
                        <span>
                          <strong>{entry.authorName}</strong> ·{" "}
                          <span className="mono">{entry.type.replace("_", " ")}</span>
                        </span>
                        <span>{formatDateTime(entry.createdAt)}</span>
                      </div>
                      <div style={{ fontSize: 13 }}>{entry.message}</div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Runbook Checklist + Action Items */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Runbook Checklist</h2>
              {incident.checklistProgress?.length > 0 && (
                <span className="badge badge-brand mono">
                  {completedSteps}/{incident.checklistProgress.length}
                </span>
              )}
            </div>
            <div className="card-body">
              {!incident.checklistProgress?.length ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
                  No runbook checklist attached to this incident.
                </p>
              ) : (
                incident.checklistProgress.map((step) => (
                  <label
                    key={step._id}
                    className={`checklist-item ${step.completed ? "completed" : ""}`}
                    style={{ cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(step.completed)}
                      onChange={(e) => handleToggleStep(step._id, e.target.checked)}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 13,
                          textDecoration: step.completed ? "line-through" : "none",
                        }}
                      >
                        {step.text}
                      </div>
                      {step.command && (
                        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
                          <code className="cmd-snippet">{step.command}</code>
                          <CopyCommandButton command={step.command} size={12} />
                        </div>
                      )}
                      {step.completed && step.completedBy && (
                        <div style={{ fontSize: 11, color: "var(--ok)", marginTop: 4 }}>
                          Done by {step.completedBy}
                        </div>
                      )}
                    </div>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Follow-Up Action Items</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActionOpen(true)}
              >
                <Plus size={13} /> Add
              </button>
            </div>
            <div className="card-body">
              {!incident.actionItems?.length ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
                  Log preventive tasks to stop this incident from recurring.
                </p>
              ) : (
                incident.actionItems.map((item) => (
                  <div
                    key={item._id}
                    style={{
                      padding: "10px 0",
                      borderBottom: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <PriorityBadge priority={item.priority} />
                      <ActionStatusBadge status={item.status} />
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {item.owner || "Unassigned"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Status Transition Modal */}
      <Modal
        open={Boolean(transitionTarget)}
        title={`Transition to "${transitionTarget}"`}
        onClose={() => setTransitionTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTransitionTarget(null)}>
              Cancel
            </button>
            <button
              type="submit"
              form="transition-form"
              className="btn btn-primary"
              disabled={transitioning}
            >
              {transitioning ? "Updating..." : "Confirm Transition"}
            </button>
          </>
        }
      >
        <form id="transition-form" onSubmit={handleTransition}>
          {transitionError && <div className="form-error">{transitionError}</div>}
          {transitionTarget === "Resolved" && (
            <>
              <p style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 0 }}>
                IncidentLens enforces postmortem hygiene: provide root cause and mitigation before closing.
              </p>
              <div className="field">
                <label htmlFor="res-rca">Root Cause *</label>
                <textarea
                  id="res-rca"
                  className="textarea"
                  required
                  minLength={8}
                  value={detailsForm.rootCause}
                  onChange={(e) => setDetailsForm({ ...detailsForm, rootCause: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="res-mit">Mitigation Summary *</label>
                <textarea
                  id="res-mit"
                  className="textarea"
                  required
                  minLength={8}
                  value={detailsForm.mitigation}
                  onChange={(e) => setDetailsForm({ ...detailsForm, mitigation: e.target.value })}
                />
              </div>
            </>
          )}
          <div className="field">
            <label htmlFor="trans-note">Timeline Note (optional)</label>
            <input
              id="trans-note"
              className="input"
              placeholder="Reason or context for this status update..."
              value={transitionNote}
              onChange={(e) => setTransitionNote(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Quick Action Item Modal */}
      <Modal
        open={actionOpen}
        title="Add Preventive Action Item"
        onClose={() => setActionOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setActionOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="quick-action-form" className="btn btn-primary">
              Create Item
            </button>
          </>
        }
      >
        <form id="quick-action-form" onSubmit={handleCreateAction}>
          <div className="field">
            <label htmlFor="qa-title">Task Title *</label>
            <input
              id="qa-title"
              className="input"
              required
              minLength={4}
              placeholder="e.g. Add alert rule for connection pool saturation > 75%"
              value={actionForm.title}
              onChange={(e) => setActionForm({ ...actionForm, title: e.target.value })}
            />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="qa-owner">Owner</label>
              <input
                id="qa-owner"
                className="input"
                placeholder="Engineer name"
                value={actionForm.owner}
                onChange={(e) => setActionForm({ ...actionForm, owner: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="qa-priority">Priority</label>
              <select
                id="qa-priority"
                className="select"
                value={actionForm.priority}
                onChange={(e) => setActionForm({ ...actionForm, priority: e.target.value })}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="qa-due">Due Date</label>
            <input
              id="qa-due"
              type="date"
              className="input"
              value={actionForm.dueDate}
              onChange={(e) => setActionForm({ ...actionForm, dueDate: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Postmortem Markdown Modal */}
      <Modal
        open={pmModal.open}
        title={`Postmortem Report — ${pmModal.filename}`}
        onClose={() => setPmModal({ open: false, filename: "", markdown: "" })}
        large
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={handleCopyMarkdown}>
              <Copy size={15} /> Copy Markdown
            </button>
            <button type="button" className="btn btn-primary" onClick={handleDownloadMarkdown}>
              <Download size={15} /> Download .md
            </button>
          </>
        }
      >
        <pre className="markdown-preview">{pmModal.markdown}</pre>
      </Modal>
    </div>
  );
}
