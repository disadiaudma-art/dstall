export class AppError extends Error {
  constructor(status, message, code = 'ERROR', details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function notFound(_req, _res, next) {
  next(new AppError(404, 'Route not found', 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      code: 'VALIDATION',
      message: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ')
    });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ code: 'DUPLICATE', message: 'A record with that value already exists' });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ code: 'BAD_ID', message: 'Invalid id' });
  }
  if (err?.name === 'MulterError') {
    return res.status(400).json({ code: 'UPLOAD', message: err.message });
  }
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    code: err.code || 'ERROR',
    message: status >= 500 ? 'Something went wrong on the server' : err.message,
    details: err.details
  });
}
