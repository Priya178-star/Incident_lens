const mongoose = require("mongoose");

const actionItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Action item title is required"],
      trim: true,
      minlength: 4,
      maxlength: 160,
    },
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Incident",
      required: [true, "Linked incident is required"],
      index: true,
    },
    owner: {
      type: String,
      trim: true,
      default: "Unassigned",
      maxlength: 80,
    },
    priority: {
      type: String,
      enum: ["High", "Medium", "Low"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Done"],
      default: "Open",
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 600,
      default: "",
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ActionItem", actionItemSchema);
