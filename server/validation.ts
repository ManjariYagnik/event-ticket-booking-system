import { ApiError } from "./errors.ts";
export function label(value: unknown, field: string, max = 160) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new ApiError(
      400,
      field + " must contain 1 to " + max + " characters.",
    );
  return value.trim();
}

export function count(value: unknown, field: string, min = 1) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > 1000000
  )
    throw new ApiError(
      400,
      field + " must be a whole number from " + min + " to 1000000.",
    );
  return value;
}
export function cents(value: unknown) {
  if (
    typeof value !== "number" ||
    !/^\d+(\.\d{1,2})?$/.test(String(value)) ||
    value > 10000000
  )
    throw new ApiError(
      400,
      "Price must be between 0 and 10000000 with at most two decimal places.",
    );
  return Math.round(value * 100);
}

export function day(value: string) {
  const date = new Date(value + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new ApiError(400, "Dates must use a valid YYYY-MM-DD.");
  return value;
}
export function timestamp(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  )
    throw new ApiError(
      400,
      "Event start must include a valid date, time and timezone.",
    );
  day(value.slice(0, 10));
  return new Date(value).toISOString();
}
