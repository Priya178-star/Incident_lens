const { env, validateEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const { seedDatabase } = require("./utils/seedData");
const { createApp } = require("./app");

async function startServer() {
  validateEnv({ requireMongo: true });
  await connectDB(env.mongoUri);

  // Auto-seed demo data on first launch when database is empty
  if (env.demoMode) {
    const seedResult = await seedDatabase({ reset: false });
    if (!seedResult.skipped) {
      console.log("Auto-seeded demo workspace (demo@incidentlens.dev / DemoPass@123).");
    }
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`IncidentLens API listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Closing server gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
