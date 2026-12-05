export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(code);
    this.name = "AppError";
  }

  static badRequest(code: string, details?: unknown): AppError {
    return new AppError(400, code, details);
  }

  static unauthorized(): AppError {
    return new AppError(401, "UNAUTHORIZED");
  }

  static forbidden(code = "FORBIDDEN"): AppError {
    return new AppError(403, code);
  }

  static notFound(code = "NOT_FOUND"): AppError {
    return new AppError(404, code);
  }

  static conflict(code: string, details?: unknown): AppError {
    return new AppError(409, code, details);
  }

  static unprocessable(code: string, details?: unknown): AppError {
    return new AppError(422, code, details);
  }
}
