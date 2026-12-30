const jwt = require("jsonwebtoken");
const { env } = require("../config/env");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new AppError("Authentication required. Please sign in.", 401, "UNAUTHORIZED");
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new AppError("Authentication token is missing.", 401, "UNAUTHORIZED");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw new AppError("Invalid or expired session token. Please sign in again.", 401, "TOKEN_INVALID");
  }

  const user = await User.findById(decoded.sub).select("-passwordHash");
  if (!user) {
    throw new AppError("User account associated with this token no longer exists.", 401, "USER_NOT_FOUND");
  }

  req.user = user;
  next();
});

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new AppError("You do not have permission to perform this action.", 403, "FORBIDDEN")
      );
    }
    return next();
  };
}

module.exports = { protect, requireRole };
