const API_BASE = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "incidentlens_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status = 500, code = "ERROR", details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (networkErr) {
    throw new ApiError(
      "Unable to reach the IncidentLens API server. Make sure the backend is running on port 5000.",
      0,
      "NETWORK_ERROR"
    );
  }

  const contentType = response.headers.get("content-type") || "";
  if (options.rawText) {
    if (!response.ok) {
      throw new ApiError("Failed to download document.", response.status);
    }
    return response.text();
  }

  const payload = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    const err = payload?.error || {};
    const fallbackMessage =
      !payload && [500, 502, 503, 504].includes(response.status)
        ? `Backend API is not responding (HTTP ${response.status}). Make sure backend/.env is configured and the backend is running on http://localhost:5000.`
        : `Request failed with status ${response.status}`;
    throw new ApiError(
      err.message || fallbackMessage,
      response.status,
      err.code || "REQUEST_FAILED",
      err.details || null
    );
  }

  return payload;
}

export const api = {
  // Auth
  login: (body) => request("/auth/login", { method: "POST", body }),
  register: (body) => request("/auth/register", { method: "POST", body }),
  demoLogin: () => request("/auth/demo", { method: "POST" }),
  me: () => request("/auth/me"),

  // Analytics
  getDashboard: () => request("/analytics/dashboard"),

  // Services
  getServices: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/services${qs ? `?${qs}` : ""}`);
  },
  createService: (body) => request("/services", { method: "POST", body }),
  updateService: (id, body) => request(`/services/${id}`, { method: "PATCH", body }),
  deleteService: (id) => request(`/services/${id}`, { method: "DELETE" }),

  // Runbooks
  getRunbooks: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/runbooks${qs ? `?${qs}` : ""}`);
  },
  createRunbook: (body) => request("/runbooks", { method: "POST", body }),
  updateRunbook: (id, body) => request(`/runbooks/${id}`, { method: "PATCH", body }),
  deleteRunbook: (id) => request(`/runbooks/${id}`, { method: "DELETE" }),

  // Incidents
  getIncidents: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/incidents${qs ? `?${qs}` : ""}`);
  },
  getIncident: (id) => request(`/incidents/${id}`),
  createIncident: (body) => request("/incidents", { method: "POST", body }),
  updateIncident: (id, body) => request(`/incidents/${id}`, { method: "PATCH", body }),
  transitionIncident: (id, body) => request(`/incidents/${id}/transition`, { method: "POST", body }),
  addTimelineEntry: (id, body) => request(`/incidents/${id}/timeline`, { method: "POST", body }),
  toggleChecklistItem: (id, itemId, completed) =>
    request(`/incidents/${id}/checklist/${itemId}`, { method: "PATCH", body: { completed } }),
  getPostmortem: (id) => request(`/incidents/${id}/postmortem`),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: "DELETE" }),

  // Action Items
  getActionItems: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/action-items${qs ? `?${qs}` : ""}`);
  },
  createActionItem: (body) => request("/action-items", { method: "POST", body }),
  updateActionItem: (id, body) => request(`/action-items/${id}`, { method: "PATCH", body }),
  deleteActionItem: (id) => request(`/action-items/${id}`, { method: "DELETE" }),
};
