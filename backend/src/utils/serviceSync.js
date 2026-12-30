const Incident = require("../models/Incident");
const Service = require("../models/Service");
const { deriveServiceStatus } = require("../utils/incidentRules");

/**
 * Keeps a service's operational status in sync with its active incidents.
 */
async function syncServiceHealth(serviceId) {
  if (!serviceId) return null;

  const activeIncidents = await Incident.find({
    service: serviceId,
    status: { $ne: "Resolved" },
  })
    .select("severity")
    .lean();

  const nextStatus = deriveServiceStatus(activeIncidents);
  return Service.findByIdAndUpdate(serviceId, { status: nextStatus }, { new: true });
}

module.exports = { syncServiceHealth };
