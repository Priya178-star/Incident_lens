const Service = require("../models/Service");
const Incident = require("../models/Incident");
const Runbook = require("../models/Runbook");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const listServices = asyncHandler(async (req, res) => {
  const { environment, status, search } = req.query;
  const filter = {};

  if (environment && ["prod", "staging", "dev"].includes(environment)) {
    filter.environment = environment;
  }
  if (status && ["operational", "degraded", "major_outage"].includes(status)) {
    filter.status = status;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: regex }, { team: regex }, { owner: regex }];
  }

  const services = await Service.find(filter).sort({ tier: 1, name: 1 }).lean();

  // Enrich with live incident counts & last 30d downtime
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const stats = await Incident.aggregate([
    {
      $group: {
        _id: "$service",
        totalIncidents: { $sum: 1 },
        activeIncidents: {
          $sum: { $cond: [{ $ne: ["$status", "Resolved"] }, 1, 0] },
        },
        downtime30dMinutes: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "Resolved"] },
                  { $in: ["$severity", ["P1", "P2"]] },
                  { $gte: ["$startedAt", thirtyDaysAgo] },
                ],
              },
              { $ifNull: ["$durationMinutes", 0] },
              0,
            ],
          },
        },
      },
    },
  ]);

  const statsMap = new Map(stats.map((s) => [String(s._id), s]));
  const totalWindowMinutes = 30 * 24 * 60;

  const enriched = services.map((service) => {
    const s = statsMap.get(String(service._id)) || {
      totalIncidents: 0,
      activeIncidents: 0,
      downtime30dMinutes: 0,
    };
    const uptimePct = Math.max(
      0,
      Number((((totalWindowMinutes - s.downtime30dMinutes) / totalWindowMinutes) * 100).toFixed(3))
    );
    return {
      ...service,
      metrics: {
        totalIncidents: s.totalIncidents,
        activeIncidents: s.activeIncidents,
        downtime30dMinutes: s.downtime30dMinutes,
        uptime30dPct: uptimePct,
      },
    };
  });

  res.status(200).json({
    success: true,
    count: enriched.length,
    data: enriched,
  });
});

const getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).lean();
  if (!service) {
    throw new AppError("Service not found.", 404, "SERVICE_NOT_FOUND");
  }

  const [recentIncidents, runbooks] = await Promise.all([
    Incident.find({ service: service._id })
      .sort({ startedAt: -1 })
      .limit(10)
      .select("code title severity status startedAt resolvedAt durationMinutes assignee")
      .lean(),
    Runbook.find({ service: service._id }).select("title category estimatedMinutes steps").lean(),
  ]);

  res.status(200).json({
    success: true,
    data: { ...service, recentIncidents, runbooks },
  });
});

const createService = asyncHandler(async (req, res) => {
  const service = await Service.create(req.body);
  res.status(201).json({
    success: true,
    data: service,
  });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError("Service not found.", 404, "SERVICE_NOT_FOUND");
  }

  Object.assign(service, req.body);
  await service.save();

  res.status(200).json({
    success: true,
    data: service,
  });
});

const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError("Service not found.", 404, "SERVICE_NOT_FOUND");
  }

  const linkedIncidents = await Incident.countDocuments({ service: service._id });
  if (linkedIncidents > 0) {
    throw new AppError(
      `Cannot delete "${service.name}" while ${linkedIncidents} incident(s) reference it.`,
      409,
      "SERVICE_IN_USE"
    );
  }

  await service.deleteOne();
  res.status(200).json({
    success: true,
    data: { deletedId: service._id },
  });
});

module.exports = {
  listServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
};
