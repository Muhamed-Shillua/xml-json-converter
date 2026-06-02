export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const status = `${statusCode}`.startsWith("4") ? "fail" : "error";
  const isProduction = process.env.NODE_ENV === "production";

  const response = {
    status,
    message: err.message || "An unexpected error occurred.",
  };

  if (!isProduction) {
    response.stack = err.stack;
    response.error = err;
  }

  if (statusCode === 500) {
    console.error("[CRITICAL ERROR]:", err);
  }

  res.status(statusCode).json(response);
};
