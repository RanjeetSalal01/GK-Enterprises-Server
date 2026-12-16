import { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { HttpError } from "./HttpError.ts";

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.statusCode).json({ error: error.message });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    response.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    response.status(400).json({ error: `Invalid value for ${error.path}.` });
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    response
      .status(409)
      .json({ error: "A record with the same unique value already exists." });
    return;
  }

  console.error(error);
  response.status(500).json({ error: "Internal server error." });
};
