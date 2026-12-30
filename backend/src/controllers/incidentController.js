const Incident = require("../models/Incident");
const Service = require("../models/Service");
const Runbook = require("../models/Runbook");
const ActionItem = require("../models/ActionItem");
const { getNextIncidentCode } = require("../models/Counter");
const {
  canTransitionStatus,
  calculateDurationMinutes,
  validateResolutionPayload,
} = require("../utils/incidentRules");
const { generatePostmortemMarkdown } = require("../utils/postmortemGenerator");
const { syncServiceHealth } = require("../utils/serviceSync");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, service, search, activeOnly } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (activeOnly === "true") filter.status = { $ne: "Resolved" };
  if (severity) filter.severity = severity;
  if (service) filter.service = service;

  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ code: regex }, { title: regex }, { assignee: regex }, { tags: regex }];
  }

  const incidents = await Incident.find(filter)
    .populate("service", "name environment tier status owner team")
    .populate("runbook", "title category estimatedMinutes")
    .sort({ startedAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: incidents.length,
    data: incidents,
  });
});

const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate("service", "name environment tier status owner team slaTargetPct repoUrl")
    .populate("runbook", "title category estimatedMinutes")
    .lean();

  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  const actionItems = await ActionItem.find({ incident: incident._id })
    .sort({ status: 1, dueDate: 1, createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: { ...incident, actionItems },
  });
});

const createIncident = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  const service = await Service.findById(payload.service);
  if (!service) {
    throw new AppError("Referenced service does not exist.", 404, "SERVICE_NOT_FOUND");
  }

  let checklistProgress = [];
  let runbookId = null;

  if (payload.runbook) {
    const runbook = await Runbook.findById(payload.runbook).lean();
    if (!runbook) {
      throw new AppError("Selected runbook does not exist.", 404, "RUNBOOK_NOT_FOUND");
    }
    runbookId = runbook._id;
    checklistProgress = (runbook.steps || []).map((step) => ({
      text: step.text,
      command: step.command || "",
      completed: false,
      completedAt: null,
      completedBy: null,
    }));
  }

  const code = await getNextIncidentCode();
  const startedAt = payload.startedAt ? new Date(payload.startedAt) : new Date();
  const actorName = req.user?.name || "System";

  const incident = await Incident.create({
    code,
    title: payload.title,
    severity: payload.severity,
    status: "Investigating",
    service: service._id,
    runbook: runbookId,
    assignee: payload.assignee || actorName,
    summary: payload.summary || "",
    impactSummary: payload.impactSummary || "",
    tags: payload.tags || [],
    startedAt,
    checklistProgress,
    createdBy: req.user?._id || null,
    timeline: [
      {
        type: "status_change",
        message: `Incident ${code} opened with severity ${payload.severity} on ${service.name}.`,
        authorName: actorName,
        createdAt: startedAt,
      },
    ],
  });

  await syncServiceHealth(service._id);

  const populated = await Incident.findById(incident._id)
    .populate("service", "name environment tier status owner team")
    .populate("runbook", "title category estimatedMinutes");

  res.status(201).json({
    success: true,
    data: populated,
  });
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  const previousServiceId = String(incident.service);
  const payload = { ...req.body };

  if (payload.service && payload.service !== previousServiceId) {
    const newService = await Service.exists({ _id: payload.service });
    if (!newService) {
      throw new AppError("Referenced service does not exist.", 404, "SERVICE_NOT_FOUND");
    }
  }

  // Attach runbook checklist when attaching a new runbook
  if (payload.runbook !== undefined) {
    if (!payload.runbook) {
      payload.runbook = null;
    } else if (String(payload.runbook) !== String(incident.runbook || "")) {
      const runbook = await Runbook.findById(payload.runbook).lean();
      if (!runbook) {
        throw new AppError("Selected runbook does not exist.", 404, "RUNBOOK_NOT_FOUND");
      }
      incident.checklistProgress = (runbook.steps || []).map((step) => ({
        text: step.text,
        command: step.command || "",
        completed: false,
        completedAt: null,
        completedBy: null,
      }));
      incident.timeline.push({
        type: "investigation",
        message: `Attached runbook "${runbook.title}" (${runbook.steps.length} steps).`,
        authorName: req.user?.name || "System",
      });
    }
  }

  Object.assign(incident, payload);
  await incident.save();

  await syncServiceHealth(incident.service);
  if (previousServiceId !== String(incident.service)) {
    await syncServiceHealth(previousServiceId);
  }

  const populated = await Incident.findById(incident._id)
    .populate("service", "name environment tier status owner team slaTargetPct repoUrl")
    .populate("runbook", "title category estimatedMinutes");

  res.status(200).json({ success: true, data: populated });
});

const transitionIncidentStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, note, rootCause, mitigation } = req.body;
  const incident = await Incident.findById(req.params.id);

  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  if (!canTransitionStatus(incident.status, nextStatus)) {
    throw new AppError(
      `Invalid status transition from "${incident.status}" to "${nextStatus}".`,
      400,
      "INVALID_TRANSITION"
    );
  }

  if (rootCause !== undefined) incident.rootCause = rootCause;
  if (mitigation !== undefined) incident.mitigation = mitigation;

  const actorName = req.user?.name || "System";
  const now = new Date();
  const prevStatus = incident.status;

  if (nextStatus === "Resolved") {
    const errors = validateResolutionPayload({
      rootCause: incident.rootCause,
      mitigation: incident.mitigation,
    });
    if (errors.length > 0) {
      throw new AppError(
        errors.join(" "),
        400,
        "RESOLUTION_DETAILS_REQUIRED",
        errors.map((message) => ({ field: "resolution", message }))
      );
    }

    incident.resolvedAt = now;
    incident.durationMinutes = calculateDurationMinutes(incident.startedAt, now);
    if (!incident.identifiedAt) incident.identifiedAt = now;
  }

  if (nextStatus === "Identified" && !incident.identifiedAt) {
    incident.identifiedAt = now;
  }

  if (prevStatus === "Resolved" && nextStatus === "Investigating") {
    incident.resolvedAt = null;
    incident.durationMinutes = null;
  }

  incident.status = nextStatus;
  incident.timeline.push({
    type: "status_change",
    message: note
      ? `Status changed: ${prevStatus} -> ${nextStatus}. ${note}`
      : `Status changed: ${prevStatus} -> ${nextStatus}.`,
    authorName: actorName,
    createdAt: now,
  });

  await incident.save();
  await syncServiceHealth(incident.service);

  const populated = await Incident.findById(incident._id)
    .populate("service", "name environment tier status owner team slaTargetPct repoUrl")
    .populate("runbook", "title category estimatedMinutes");

  res.status(200).json({ success: true, data: populated });
});

const addTimelineEntry = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  incident.timeline.push({
    type: req.body.type,
    message: req.body.message,
    authorName: req.user?.name || "System",
    createdAt: new Date(),
  });

  await incident.save();

  res.status(201).json({
    success: true,
    data: incident.timeline[incident.timeline.length - 1],
  });
});

const toggleChecklistItem = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  const step = incident.checklistProgress.id(req.params.itemId);
  if (!step) {
    throw new AppError("Checklist item not found.", 404, "CHECKLIST_ITEM_NOT_FOUND");
  }

  step.completed = req.body.completed;
  step.completedAt = req.body.completed ? new Date() : null;
  step.completedBy = req.body.completed ? req.user?.name || "Engineer" : null;

  await incident.save();

  res.status(200).json({
    success: true,
    data: incident.checklistProgress,
  });
});

const exportPostmortem = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate("service", "name environment tier owner team slaTargetPct")
    .lean();

  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  const actionItems = await ActionItem.find({ incident: incident._id })
    .sort({ priority: 1, createdAt: 1 })
    .lean();

  const markdown = generatePostmortemMarkdown(incident, actionItems);
  const filename = `${incident.code.toLowerCase()}-postmortem.md`;

  if (req.query.format === "download") {
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(markdown);
  }

  return res.status(200).json({
    success: true,
    data: { filename, markdown },
  });
});

const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError("Incident not found.", 404, "INCIDENT_NOT_FOUND");
  }

  const serviceId = incident.service;
  await ActionItem.deleteMany({ incident: incident._id });
  await incident.deleteOne();
  await syncServiceHealth(serviceId);

  res.status(200).json({
    success: true,
    data: { deletedId: incident._id },
  });
});

module.exports = {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  transitionIncidentStatus,
  addTimelineEntry,
  toggleChecklistItem,
  exportPostmortem,
  deleteIncident,
};
