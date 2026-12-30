const mongoose = require("mongoose");
const { SEVERITIES, INCIDENT_STATUSES } = require("../utils/incidentRules");

const timelineEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["status_change", "investigation", "mitigation", "communication", "note"],
      default: "note",
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    authorName: {
      type: String,
      trim: true,
      default: "System",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const checklistItemSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 240 },
    command: { type: String, trim: true, maxlength: 300, default: "" },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    completedBy: { type: String, trim: true, default: null },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, "Incident title is required"],
      trim: true,
      minlength: 5,
      maxlength: 140,
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: "P3",
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: "Investigating",
      index: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [true, "Affected service is required"],
      index: true,
    },
    runbook: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Runbook",
      default: null,
    },
    assignee: {
      type: String,
      trim: true,
      default: "Unassigned",
      maxlength: 80,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    impactSummary: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    mitigation: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    tags: {
      type: [String],
      default: [],
    },
    startedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    identifiedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      default: null,
      min: 0,
    },
    checklistProgress: {
      type: [checklistItemSchema],
      default: [],
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

incidentSchema.index({ status: 1, severity: 1, startedAt: -1 });

module.exports = mongoose.model("Incident", incidentSchema);
