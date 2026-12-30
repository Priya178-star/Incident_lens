const express = require("express");
const authRoutes = require("./authRoutes");
const serviceRoutes = require("./serviceRoutes");
const runbookRoutes = require("./runbookRoutes");
const incidentRoutes = require("./incidentRoutes");
const actionItemRoutes = require("./actionItemRoutes");
const analyticsRoutes = require("./analyticsRoutes");

const router = express.Router();

router.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: "incidentlens-api",
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use("/auth", authRoutes);
router.use("/services", serviceRoutes);
router.use("/runbooks", runbookRoutes);
router.use("/incidents", incidentRoutes);
router.use("/action-items", actionItemRoutes);
router.use("/analytics", analyticsRoutes);

module.exports = router;
