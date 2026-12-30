const Incident = require("../models/Incident");
const Service = require("../models/Service");
const ActionItem = require("../models/ActionItem");
const { SEVERITY_META } = require("../utils/incidentRules");
const asyncHandler = require("../utils/asyncHandler");

/**
 * Generates live reliability metrics using MongoDB aggregation pipelines.
 */
const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const sixWeeksAgo = new Date();
  sixWeeksAgo.setDate(sixWeeksAgo.getDate() - 42);

  const [facetResult, serviceCounts, openActionItems, recentActive] = await Promise.all([
    Incident.aggregate([
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalIncidents: { $sum: 1 },
                activeCount: {
                  $sum: { $cond: [{ $ne: ["$status", "Resolved"] }, 1, 0] },
                },
                activeCritical: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ["$status", "Resolved"] },
                          { $in: ["$severity", ["P1", "P2"]] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                resolvedCount: {
                  $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] },
                },
                avgMttrMinutes: {
                  $avg: {
                    $cond: [{ $eq: ["$status", "Resolved"] }, "$durationMinutes", null],
                  },
                },
                totalDowntimeMinutes: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$status", "Resolved"] },
                          { $in: ["$severity", ["P1", "P2"]] },
                        ],
                      },
                      { $ifNull: ["$durationMinutes", 0] },
                      0,
                    ],
                  },
                },
              },
            },
          ],
          bySeverity: [
            {
              $group: {
                _id: "$severity",
                count: { $sum: 1 },
                avgMttr: {
                  $avg: {
                    $cond: [{ $eq: ["$status", "Resolved"] }, "$durationMinutes", null],
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
          ],
          byStatus: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ],
          topServices: [
            {
              $group: {
                _id: "$service",
                incidentCount: { $sum: 1 },
                downtimeMinutes: {
                  $sum: { $ifNull: ["$durationMinutes", 0] },
                },
              },
            },
            { $sort: { incidentCount: -1, downtimeMinutes: -1 } },
            { $limit: 5 },
            {
              $lookup: {
                from: "services",
                localField: "_id",
                foreignField: "_id",
                as: "serviceDoc",
              },
            },
            { $unwind: { path: "$serviceDoc", preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 1,
                name: { $ifNull: ["$serviceDoc.name", "Unknown"] },
                environment: "$serviceDoc.environment",
                status: "$serviceDoc.status",
                incidentCount: 1,
                downtimeMinutes: 1,
              },
            },
          ],
          weeklyTrend: [
            { $match: { startedAt: { $gte: sixWeeksAgo } } },
            {
              $group: {
                _id: {
                  year: { $isoWeekYear: "$startedAt" },
                  week: { $isoWeek: "$startedAt" },
                },
                count: { $sum: 1 },
                highSeverity: {
                  $sum: { $cond: [{ $in: ["$severity", ["P1", "P2"]] }, 1, 0] },
                },
              },
            },
            { $sort: { "_id.year": 1, "_id.week": 1 } },
          ],
          resolvedForSla: [
            { $match: { status: "Resolved", durationMinutes: { $ne: null } } },
            { $project: { severity: 1, durationMinutes: 1 } },
          ],
        },
      },
    ]),
    Service.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ActionItem.countDocuments({ status: { $ne: "Done" } }),
    Incident.find({ status: { $ne: "Resolved" } })
      .populate("service", "name environment tier")
      .sort({ severity: 1, startedAt: -1 })
      .limit(6)
      .lean(),
  ]);

  const facet = facetResult[0] || {};
  const rawSummary = (facet.summary && facet.summary[0]) || {
    totalIncidents: 0,
    activeCount: 0,
    activeCritical: 0,
    resolvedCount: 0,
    avgMttrMinutes: 0,
    totalDowntimeMinutes: 0,
  };

  // Compute SLA compliance % across resolved incidents using severity response targets
  const resolvedList = facet.resolvedForSla || [];
  const slaMetCount = resolvedList.filter((inc) => {
    const target = SEVERITY_META[inc.severity]?.slaTargetMinutes;
    return target ? inc.durationMinutes <= target : true;
  }).length;
  const slaCompliancePct =
    resolvedList.length > 0
      ? Number(((slaMetCount / resolvedList.length) * 100).toFixed(1))
      : 100;

  const serviceStatusMap = { operational: 0, degraded: 0, major_outage: 0 };
  for (const row of serviceCounts) {
    if (serviceStatusMap[row._id] !== undefined) {
      serviceStatusMap[row._id] = row.count;
    }
  }
  const totalServices =
    serviceStatusMap.operational + serviceStatusMap.degraded + serviceStatusMap.major_outage;

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalIncidents: rawSummary.totalIncidents,
        activeCount: rawSummary.activeCount,
        activeCritical: rawSummary.activeCritical,
        resolvedCount: rawSummary.resolvedCount,
        avgMttrMinutes: Math.round(rawSummary.avgMttrMinutes || 0),
        totalDowntimeMinutes: Math.round(rawSummary.totalDowntimeMinutes || 0),
        slaCompliancePct,
        openActionItems,
        totalServices,
        serviceHealth: serviceStatusMap,
      },
      bySeverity: ["P1", "P2", "P3", "P4"].map((sev) => {
        const match = (facet.bySeverity || []).find((r) => r._id === sev);
        return {
          severity: sev,
          count: match ? match.count : 0,
          avgMttrMinutes: match && match.avgMttr ? Math.round(match.avgMttr) : 0,
        };
      }),
      byStatus: ["Investigating", "Identified", "Monitoring", "Resolved"].map((status) => {
        const match = (facet.byStatus || []).find((r) => r._id === status);
        return { status, count: match ? match.count : 0 };
      }),
      topServices: facet.topServices || [],
      weeklyTrend: (facet.weeklyTrend || []).map((w) => ({
        label: `W${w._id.week}`,
        year: w._id.year,
        count: w.count,
        highSeverity: w.highSeverity,
      })),
      recentActive,
    },
  });
});

module.exports = { getDashboardAnalytics };
