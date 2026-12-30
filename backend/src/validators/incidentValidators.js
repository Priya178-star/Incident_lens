const { z } = require("zod");
const { SEVERITIES, INCIDENT_STATUSES } = require("../utils/incidentRules");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier format");
const optionalObjectId = z
  .string()
  .trim()
  .refine((val) => val === "" || /^[a-f\d]{24}$/i.test(val), "Invalid identifier format")
  .nullable()
  .optional();

const createIncidentSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters").max(140),
  severity: z.enum(SEVERITIES).default("P3"),
  service: objectId,
  runbook: optionalObjectId,
  assignee: z.string().trim().max(80).optional().default("Unassigned"),
  summary: z.string().trim().max(1000).optional().default(""),
  impactSummary: z.string().trim().max(1000).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).optional().default([]),
  startedAt: z.string().datetime({ offset: true }).optional(),
});

const updateIncidentSchema = z.object({
  title: z.string().trim().min(5).max(140).optional(),
  severity: z.enum(SEVERITIES).optional(),
  service: objectId.optional(),
  runbook: optionalObjectId,
  assignee: z.string().trim().max(80).optional(),
  summary: z.string().trim().max(1000).optional(),
  impactSummary: z.string().trim().max(1000).optional(),
  rootCause: z.string().trim().max(2000).optional(),
  mitigation: z.string().trim().max(2000).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
});

const transitionIncidentSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  note: z.string().trim().max(600).optional().default(""),
  rootCause: z.string().trim().max(2000).optional(),
  mitigation: z.string().trim().max(2000).optional(),
});

const addTimelineSchema = z.object({
  type: z
    .enum(["investigation", "mitigation", "communication", "note"])
    .default("note"),
  message: z.string().trim().min(3, "Update message must be at least 3 characters").max(1000),
});

const toggleChecklistSchema = z.object({
  completed: z.boolean(),
});

module.exports = {
  createIncidentSchema,
  updateIncidentSchema,
  transitionIncidentSchema,
  addTimelineSchema,
  toggleChecklistSchema,
};
