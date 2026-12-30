const ActionItem = require("../models/ActionItem");
const Incident = require("../models/Incident");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const listActionItems = asyncHandler(async (req, res) => {
  const { status, priority, incident } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (incident) filter.incident = incident;

  const items = await ActionItem.find(filter)
    .populate({
      path: "incident",
      select: "code title severity status",
    })
    .sort({ status: 1, dueDate: 1, createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: items.length,
    data: items,
  });
});

const createActionItem = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  const exists = await Incident.exists({ _id: payload.incident });
  if (!exists) {
    throw new AppError("Referenced incident does not exist.", 404, "INCIDENT_NOT_FOUND");
  }

  payload.dueDate = payload.dueDate ? new Date(payload.dueDate) : null;
  if (payload.status === "Done") {
    payload.completedAt = new Date();
  }

  const item = await ActionItem.create(payload);
  await item.populate({ path: "incident", select: "code title severity status" });

  res.status(201).json({ success: true, data: item });
});

const updateActionItem = asyncHandler(async (req, res) => {
  const item = await ActionItem.findById(req.params.id);
  if (!item) {
    throw new AppError("Action item not found.", 404, "ACTION_ITEM_NOT_FOUND");
  }

  const payload = { ...req.body };
  if (payload.dueDate !== undefined) {
    payload.dueDate = payload.dueDate ? new Date(payload.dueDate) : null;
  }

  if (payload.status === "Done" && item.status !== "Done") {
    payload.completedAt = new Date();
  } else if (payload.status && payload.status !== "Done") {
    payload.completedAt = null;
  }

  Object.assign(item, payload);
  await item.save();
  await item.populate({ path: "incident", select: "code title severity status" });

  res.status(200).json({ success: true, data: item });
});

const deleteActionItem = asyncHandler(async (req, res) => {
  const item = await ActionItem.findByIdAndDelete(req.params.id);
  if (!item) {
    throw new AppError("Action item not found.", 404, "ACTION_ITEM_NOT_FOUND");
  }
  res.status(200).json({ success: true, data: { deletedId: item._id } });
});

module.exports = {
  listActionItems,
  createActionItem,
  updateActionItem,
  deleteActionItem,
};
