// Centralized error handler — consistent JSON error shape across all
// routes, no raw stack traces leaked to clients (NFR Reliability/Security).

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // eslint-disable-next-line no-console
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: 'Something went wrong. Please try again.' });
}

module.exports = errorHandler;
