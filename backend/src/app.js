const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { env } = require("./config/env");
const apiRoutes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

function createApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = env.clientUrl
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || env.nodeEnv === "development") {
          return callback(null, true);
        }
        return callback(new Error("Blocked by CORS policy"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false }));

  if (env.nodeEnv !== "test") {
    app.use(morgan("dev"));
  }

  app.get("/", (req, res) => {
    res.json({
      success: true,
      message: "IncidentLens API is running. Visit /api/v1/health for status.",
    });
  });

  app.use("/api/v1", apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
