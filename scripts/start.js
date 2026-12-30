/**
 * Single-command launcher for IncidentLens (starts backend + frontend together).
 * Usage: npm start
 */
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const rootDir = path.resolve(__dirname, "..");
const backendEnvPath = path.join(rootDir, "backend", ".env");

// Auto-create backend/.env for local MongoDB if missing
if (!fs.existsSync(backendEnvPath)) {
  const secret = crypto.randomBytes(24).toString("hex");
  const defaultEnv = [
    "PORT=5000",
    "NODE_ENV=development",
    "MONGO_URI=mongodb://127.0.0.1:27017/incidentlens",
    `JWT_SECRET=${secret}`,
    "JWT_EXPIRES_IN=7d",
    "CLIENT_URL=http://localhost:5173",
    "DEMO_MODE=true",
    "",
  ].join("\n");
  fs.writeFileSync(backendEnvPath, defaultEnv, "utf8");
  console.log("[setup] Created backend/.env using local MongoDB (mongodb://127.0.0.1:27017/incidentlens)");
}

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

function startService(name, prefixArgs, colorCode) {
  const child = spawn(npmCmd, prefixArgs, {
    cwd: rootDir,
    stdio: ["inherit", "pipe", "pipe"],
    shell: process.platform === "win32",
  });

  const tag = `\x1b[${colorCode}m[${name}]\x1b[0m`;

  child.stdout.on("data", (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) console.log(`${tag} ${line}`);
    }
  });

  child.stderr.on("data", (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) console.error(`${tag} ${line}`);
    }
  });

  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.error(`${tag} exited with code ${code}`);
    }
  });

  return child;
}

console.log("\n============================================");
console.log("  Starting IncidentLens (Full Stack MERN)");
console.log("  Backend API : http://localhost:5000");
console.log("  Frontend UI : http://localhost:5173");
console.log("  Press Ctrl+C to stop both servers.");
console.log("============================================\n");

const backend = startService("backend", ["--prefix", "backend", "run", "dev"], "36");
const frontend = startService("frontend", ["--prefix", "frontend", "run", "dev"], "35");

function shutdown() {
  console.log("\nStopping IncidentLens servers...");
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
