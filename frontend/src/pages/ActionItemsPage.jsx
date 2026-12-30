import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckSquare, Plus, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { ActionStatusBadge, PriorityBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../components/Toast";
import { formatDate } from "../utils/format";

export function ActionItemsPage() {
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    title: "",
    incident: "",
    owner: "",
    priority: "High",
    dueDate: "",
    notes: "",
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getActionItems({ status: statusFilter, priority: priorityFilter });
      setItems(res.data);
    } catch (err) {
      addToast(err.message || "Failed to load action items.", "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, addToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    api
      .getIncidents()
      .then((res) => {
        setIncidents(res.data);
        if (res.data[0]) {
          setForm((prev) => ({ ...prev, incident: prev.incident || res.data[0]._id }));
        }
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    try {
      await api.createActionItem({
        ...form,
        dueDate: form.dueDate || null,
      });
      addToast("Action item created.", "success");
      setModalOpen(false);
      setForm((prev) => ({ ...prev, title: "", owner: "", dueDate: "", notes: "" }));
      loadItems();
    } catch (err) {
      setFormError(err.message || "Could not create action item.");
    }
  };

  const handleStatusChange = async (itemId, nextStatus) => {
    try {
      const res = await api.updateActionItem(itemId, { status: nextStatus });
      setItems((prev) => prev.map((it) => (it._id === itemId ? res.data : it)));
      addToast(`Marked as ${nextStatus}.`, "success");
    } catch (err) {
      addToast(err.message || "Update failed.", "error");
    }
  };

  const handleDelete = async (itemId) => {
    if (!window.confirm("Remove this action item?")) return;
    try {
      await api.deleteActionItem(itemId);
      setItems((prev) => prev.filter((it) => it._id !== itemId));
      addToast("Action item deleted.", "info");
    } catch (err) {
      addToast(err.message || "Delete failed.", "error");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Follow-Up Action Items</h1>
          <p className="page-subtitle">
            Track postmortem preventive engineering tasks to closure so incidents don't repeat.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={16} /> New Action Item
        </button>
      </div>

      <div className="card">
        <div className="card-body" style={{ paddingBottom: 4 }}>
          <div className="toolbar">
            <select
              className="select"
              style={{ width: 160 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Done">Done</option>
            </select>
            <select
              className="select"
              style={{ width: 160 }}
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="">All priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="card-body">
            {[1, 2, 3].map((k) => (
              <div key={k} className="skeleton" style={{ height: 42, marginBottom: 8 }} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No action items match"
            description="Create preventive tasks from postmortems or add one here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action Item</th>
                  <th>Incident</th>
                  <th>Owner</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Due Date</th>
                  <th style={{ textAlign: "right" }}>Update</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.title}</div>
                      {item.notes && (
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.notes}</div>
                      )}
                    </td>
                    <td>
                      {item.incident ? (
                        <Link
                          to={`/incidents/${item.incident._id}`}
                          className="mono"
                          style={{ color: "var(--brand)", fontWeight: 600 }}
                        >
                          {item.incident.code}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{item.owner}</td>
                    <td>
                      <PriorityBadge priority={item.priority} />
                    </td>
                    <td>
                      <ActionStatusBadge status={item.status} />
                    </td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
                      {formatDate(item.dueDate)}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                        <select
                          className="select"
                          style={{ width: 124, padding: "4px 8px", fontSize: 12 }}
                          value={item.status}
                          onChange={(e) => handleStatusChange(item._id, e.target.value)}
                          aria-label={`Change status for ${item.title}`}
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Done">Done</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          style={{ color: "var(--danger)" }}
                          onClick={() => handleDelete(item._id)}
                          aria-label="Delete action item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title="New Follow-Up Action Item"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="action-item-form" className="btn btn-primary">
              Create Action Item
            </button>
          </>
        }
      >
        <form id="action-item-form" onSubmit={handleCreate}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="field">
            <label htmlFor="ai-title">Title *</label>
            <input
              id="ai-title"
              className="input"
              required
              minLength={4}
              placeholder="e.g. Add automated canary rollback check on 5xx threshold"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="ai-incident">Linked Incident *</label>
            <select
              id="ai-incident"
              className="select"
              required
              value={form.incident}
              onChange={(e) => setForm({ ...form, incident: e.target.value })}
            >
              {incidents.map((inc) => (
                <option key={inc._id} value={inc._id}>
                  {inc.code} — {inc.title}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="ai-owner">Owner</label>
              <input
                id="ai-owner"
                className="input"
                placeholder="Engineer name"
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ai-priority">Priority</label>
              <select
                id="ai-priority"
                className="select"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="ai-due">Due Date</label>
            <input
              id="ai-due"
              type="date"
              className="input"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="ai-notes">Notes</label>
            <textarea
              id="ai-notes"
              className="textarea"
              placeholder="Implementation details or acceptance criteria..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
