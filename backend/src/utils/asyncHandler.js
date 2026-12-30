/**
 * Wraps async Express route handlers so rejected promises forward cleanly
 * to the centralized errorHandler middleware.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
