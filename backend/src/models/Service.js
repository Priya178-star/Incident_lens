const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Service name is required"],
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    team: {
      type: String,
      required: [true, "Owning team is required"],
      trim: true,
      maxlength: 60,
    },
    owner: {
      type: String,
      required: [true, "Service owner is required"],
      trim: true,
      maxlength: 80,
    },
    environment: {
      type: String,
      enum: ["prod", "staging", "dev"],
      default: "prod",
    },
    tier: {
      type: String,
      enum: ["tier-0", "tier-1", "tier-2"],
      default: "tier-1",
    },
    slaTargetPct: {
      type: Number,
      min: 90,
      max: 99.999,
      default: 99.9,
    },
    status: {
      type: String,
      enum: ["operational", "degraded", "major_outage"],
      default: "operational",
    },
    repoUrl: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
  },
  { timestamps: true }
);

serviceSchema.pre("save", function buildSlug(next) {
  if (this.isModified("name") || !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }
  next();
});

module.exports = mongoose.model("Service", serviceSchema);
