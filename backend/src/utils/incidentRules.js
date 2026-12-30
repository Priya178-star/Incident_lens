const SEVERITIES = ["P1", "P2", "P3", "P4"];
const INCIDENT_STATUSES = ["Investigating", "Identified", "Monitoring", "Resolved"];

/**
 * Allowed status transitions for the incident lifecycle.
 * Prevents nonsensical jumps (e.g., jumping straight from Resolved -> Monitoring
 * without re-opening via Investigating).
 */
const ALLOWED_TRANSITIONS = {
  Investigating: ["Identified", "Monitoring", "Resolved"],
  Identified: ["Investigating", "Monitoring", "Resolved"],
  Monitoring: ["Identified", "Resolved"],
  Resolved: ["Investigating"],
};

const SEVERITY_META = {
  P1: { label: "Critical", slaTargetMinutes: 30, weight: 4 },
  P2: { label: "High", slaTargetMinutes: 120, weight: 3 },
  P3: { label: "Medium", slaTargetMinutes: 480, weight: 2 },
  P4: { label: "Low", slaTargetMinutes: 1440, weight: 1 },
};

function canTransitionStatus(fromStatus, toStatus) {
  if (fromStatus === toStatus) return false;
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

/**
 * Computes elapsed duration in whole minutes (minimum 1 if resolved after start).
 */
function calculateDurationMinutes(startedAt, resolvedAt) {
  const start = new Date(startedAt).getTime();
  const end = new Date(resolvedAt).getTime();

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return null;
  }

  const diffMs = end - start;
  return Math.max(1, Math.round(diffMs / 60000));
}

/**
 * Derives a service's live operational status from its active (non-resolved) incidents.
 */
function deriveServiceStatus(activeIncidents) {
  if (!Array.isArray(activeIncidents) || activeIncidents.length === 0) {
    return "operational";
  }

  const hasCritical = activeIncidents.some((inc) => inc.severity === "P1");
  if (hasCritical) return "major_outage";

  const hasHighOrMedium = activeIncidents.some(
    (inc) => inc.severity === "P2" || inc.severity === "P3"
  );
  if (hasHighOrMedium) return "degraded";

  return "operational";
}

/**
 * Calculates Mean Time To Resolution (MTTR) in minutes from resolved incidents.
 */
function calculateMttr(incidents) {
  const durations = (incidents || [])
    .filter((inc) => inc.status === "Resolved" && typeof inc.durationMinutes === "number")
    .map((inc) => inc.durationMinutes);

  if (durations.length === 0) return 0;
  const total = durations.reduce((sum, val) => sum + val, 0);
  return Math.round(total / durations.length);
}

/**
 * Formats minutes into a readable engineering duration string (e.g. "1h 24m").
 */
function formatDuration(minutes) {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return "Ongoing";
  }
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

/**
 * Validates that resolving an incident includes root cause & mitigation details.
 */
function validateResolutionPayload({ rootCause, mitigation }) {
  const errors = [];
  if (!rootCause || !String(rootCause).trim() || String(rootCause).trim().length < 8) {
    errors.push("Root cause (minimum 8 characters) is required before resolving an incident.");
  }
  if (!mitigation || !String(mitigation).trim() || String(mitigation).trim().length < 8) {
    errors.push("Mitigation summary (minimum 8 characters) is required before resolving an incident.");
  }
  return errors;
}

module.exports = {
  SEVERITIES,
  INCIDENT_STATUSES,
  ALLOWED_TRANSITIONS,
  SEVERITY_META,
  canTransitionStatus,
  calculateDurationMinutes,
  deriveServiceStatus,
  calculateMttr,
  formatDuration,
  validateResolutionPayload,
};
