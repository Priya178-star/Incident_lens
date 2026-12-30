const express = require("express");
const {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  transitionIncidentStatus,
  addTimelineEntry,
  toggleChecklistItem,
  exportPostmortem,
  deleteIncident,
} = require("../controllers/incidentController");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  createIncidentSchema,
  updateIncidentSchema,
  transitionIncidentSchema,
  addTimelineSchema,
  toggleChecklistSchema,
} = require("../validators/incidentValidators");

const router = express.Router();

router.use(protect);
router.get("/", listIncidents);
router.get("/:id", getIncidentById);
router.get("/:id/postmortem", exportPostmortem);
router.post("/", requireRole("engineer", "admin"), validate(createIncidentSchema), createIncident);
router.patch("/:id", requireRole("engineer", "admin"), validate(updateIncidentSchema), updateIncident);
router.post(
  "/:id/transition",
  requireRole("engineer", "admin"),
  validate(transitionIncidentSchema),
  transitionIncidentStatus
);
router.post(
  "/:id/timeline",
  requireRole("engineer", "admin"),
  validate(addTimelineSchema),
  addTimelineEntry
);
router.patch(
  "/:id/checklist/:itemId",
  requireRole("engineer", "admin"),
  validate(toggleChecklistSchema),
  toggleChecklistItem
);
router.delete("/:id", requireRole("engineer", "admin"), deleteIncident);

module.exports = router;
