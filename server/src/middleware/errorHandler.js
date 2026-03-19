/**
 * Global error handling middleware for Express.
 * Catches unhandled errors and returns consistent JSON responses.
 */

export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const message = err.message || 'Internal server error';

  console.error(`[ERROR] ${req.method} ${req.path} — ${message}`);
  if (status === 500) {
    console.error(err.stack);
  }

  res.status(status).json({
    error: true,
    message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
}
