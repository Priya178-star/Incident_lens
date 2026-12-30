const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { env } = require("../config/env");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const DEMO_EMAIL = "demo@incidentlens.dev";

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, team } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_TAKEN");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: "engineer",
    team: team || "Platform Reliability",
  });

  const token = signToken(user);
  res.status(201).json({
    success: true,
    data: { token, user: user.toSafeJSON() },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user) {
    throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  const token = signToken(user);
  res.status(200).json({
    success: true,
    data: { token, user: user.toSafeJSON() },
  });
});

/**
 * 1-click Demo login for reviewers evaluating the app without creating credentials.
 * Uses only a fixed non-admin seeded demo account.
 */
const demoLogin = asyncHandler(async (req, res) => {
  if (!env.demoMode) {
    throw new AppError("Demo mode is disabled on this server.", 403, "DEMO_DISABLED");
  }

  const user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    throw new AppError(
      "Demo account is not seeded yet. Run `npm run seed` in backend/.",
      404,
      "DEMO_USER_MISSING"
    );
  }

  const token = signToken(user);
  res.status(200).json({
    success: true,
    data: { token, user: user.toSafeJSON() },
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user.toSafeJSON() },
  });
});

module.exports = { register, login, demoLogin, getMe, DEMO_EMAIL };
