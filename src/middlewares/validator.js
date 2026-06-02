import { AppError } from "./error.js";

export const validateContentType = (expectedType) => {
  return (req, res, next) => {
    const contentType = req.headers["content-type"];

    if (!contentType || !contentType.includes(expectedType)) {
      return next(
        new AppError(
          `Invalid Content-Type. This endpoint expects '${expectedType}'.`,
          415,
        ),
      );
    }

    next();
  };
};
