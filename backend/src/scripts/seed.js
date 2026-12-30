const { env, validateEnv } = require("../config/env");
const { connectDB, disconnectDB } = require("../config/db");
const { seedDatabase } = require("../utils/seedData");

async function runSeed() {
  validateEnv({ requireMongo: true });
  await connectDB(env.mongoUri);

  console.log("Resetting and seeding IncidentLens demo data...");
  const result = await seedDatabase({ reset: true });

  console.log("Seed complete!");
  console.log("  Services created:", result.services);
  console.log("  Runbooks created:", result.runbooks);
  console.log("  Incidents created:", result.incidents);
  console.log("  Demo login:", result.demoEmail, "/ DemoPass@123");

  await disconnectDB();
}

runSeed().catch(async (err) => {
  console.error("Seed failed:", err);
  await disconnectDB();
  process.exit(1);
});
