const Runbook = require("../models/Runbook");
const Service = require("../models/Service");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

function normalizeSteps(steps) {
  return steps.map((step, index) => ({
    order: step.order || index + 1,
    text: step.text,
    command: step.command || "",
  }));
}

const listRunbooks = asyncHandler(async (req, res) => {
  const { category, service, search } = req.query;
  const filter = {};

  if (category) filter.category = category;
  if (service) filter.service = service;
  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: regex }, { summary: regex }, { category: regex }];
  }

  const runbooks = await Runbook.find(filter)
    .populate("service", "name environment tier")
    .sort({ updatedAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: runbooks.length,
    data: runbooks,
  });
});

const getRunbookById = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findById(req.params.id)
    .populate("service", "name environment tier status")
    .lean();

  if (!runbook) {
    throw new AppError("Runbook not found.", 404, "RUNBOOK_NOT_FOUND");
  }

  res.status(200).json({ success: true, data: runbook });
});

const createRunbook = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  if (payload.service === "" || payload.service === undefined) {
    payload.service = null;
  } else if (payload.service) {
    const exists = await Service.exists({ _id: payload.service });
    if (!exists) {
      throw new AppError("Selected service does not exist.", 404, "SERVICE_NOT_FOUND");
    }
  }

  payload.steps = normalizeSteps(payload.steps);
  payload.updatedBy = req.user?.name || "Platform Team";

  const runbook = await Runbook.create(payload);
  const populated = await runbook.populate("service", "name environment tier");

  res.status(201).json({ success: true, data: populated });
});

const updateRunbook = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findById(req.params.id);
  if (!runbook) {
    throw new AppError("Runbook not found.", 404, "RUNBOOK_NOT_FOUND");
  }

  const payload = { ...req.body };
  if (payload.service === "") {
    payload.service = null;
  } else if (payload.service) {
    const exists = await Service.exists({ _id: payload.service });
    if (!exists) {
      throw new AppError("Selected service does not exist.", 404, "SERVICE_NOT_FOUND");
    }
  }

  if (payload.steps) {
    payload.steps = normalizeSteps(payload.steps);
  }
  payload.updatedBy = req.user?.name || runbook.updatedBy;

  Object.assign(runbook, payload);
  await runbook.save();
  await runbook.populate("service", "name environment tier");

  res.status(200).json({ success: true, data: runbook });
});

const deleteRunbook = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findByIdAndDelete(req.params.id);
  if (!runbook) {
    throw new AppError("Runbook not found.", 404, "RUNBOOK_NOT_FOUND");
  }
  res.status(200).json({ success: true, data: { deletedId: runbook._id } });
});

module.exports = {
  listRunbooks,
  getRunbookById,
  createRunbook,
  updateRunbook,
  deleteRunbook,
};
