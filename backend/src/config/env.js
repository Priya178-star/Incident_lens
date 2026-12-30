const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  demoMode: String(process.env.DEMO_MODE || "true").toLowerCase() === "true",
};

function validateEnv({ requireMongo = true } = {}) {
  const missing = [];
  if (requireMongo && !env.mongoUri) missing.push("MONGO_URI");
  if (!env.jwtSecret) missing.push("JWT_SECRET");

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. Copy backend/.env.example to backend/.env and fill in the values.`
    );
  }

  if (env.jwtSecret.length < 16) {
    throw new Error("JWT_SECRET must be at least 16 characters long.");
  }
}

module.exports = { env, validateEnv };
