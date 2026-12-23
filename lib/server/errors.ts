export type ErrorCode = "invalid" | "forbidden" | "not_found" | "conflict" | "locked" | "rate_limited" | "bad_origin";
const STATUS: Record<ErrorCode, number> = {
  invalid: 400, forbidden: 403, bad_origin: 403, not_found: 404, conflict: 409, locked: 409, rate_limited: 429,
};

/** An expected failure with a message that is safe and useful to show. */
export class AppError extends Error {
  readonly status: number;
  constructor(readonly code: ErrorCode, message: string, readonly field?: string) {
    super(message);
    this.status = STATUS[code];
  }
}
