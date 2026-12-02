const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const DUE_DATE_MESSAGE = "Due date must be a valid date in YYYY-MM-DD format.";

/** Feature 5 (FR-003) — true for a real calendar date written as YYYY-MM-DD. */
export const isValidDateOnly = (value) => {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

/**
 * Validate an optional dueDate from a request body.
 * Returns { provided: false } when omitted, { value } (string or null) when valid, or { error }.
 */
export const parseDueDate = (body) => {
  if (!Object.prototype.hasOwnProperty.call(body, "dueDate") || body.dueDate === undefined) {
    return { provided: false };
  }
  if (body.dueDate === null) {
    return { provided: true, value: null };
  }
  if (!isValidDateOnly(body.dueDate)) {
    return { error: DUE_DATE_MESSAGE };
  }
  return { provided: true, value: body.dueDate };
};
