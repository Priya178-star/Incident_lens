const mongoose = require("mongoose");

const runbookStepSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true },
    text: { type: String, required: true, trim: true, maxlength: 240 },
    command: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { _id: false }
);

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Runbook title is required"],
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: ["Database", "Kubernetes", "Networking", "Deployment", "Auth/Security", "Other"],
      default: "Other",
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      default: null,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    estimatedMinutes: {
      type: Number,
      min: 1,
      max: 480,
      default: 15,
    },
    steps: {
      type: [runbookStepSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "A runbook must contain at least one checklist step.",
      },
    },
    updatedBy: {
      type: String,
      trim: true,
      default: "Platform Team",
    },
  },
  { timestamps: true }
);

runbookSchema.index({ title: "text", summary: "text" });

module.exports = mongoose.model("Runbook", runbookSchema);
