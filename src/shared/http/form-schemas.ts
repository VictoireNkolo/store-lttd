import { z } from "zod";

// Building blocks of the Zod schemas that read an HTML form (FormData → object).

// Hidden field written by the media picker: absent or empty means "no media".
export const optionalId = z
  .string()
  .trim()
  .max(64)
  .optional()
  .transform((value) => (value ? value : null));

// An HTML checkbox is "on" when checked and absent otherwise.
export const checkbox = z
  .string()
  .optional()
  .transform((value) => value === "on");

export const text = (max: number) => z.string().trim().max(max).default("");

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

// `<input type="date">` value → instant, in the shop's time zone (Africa/Douala, UTC+1 without daylight saving time).
// An end date covers its whole day.
export function localDate(edge: "start" | "end") {
  return z
    .string()
    .trim()
    .optional()
    .transform((value, context) => {
      if (!value) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        context.addIssue({ code: "custom", message: "invalid date" });
        return z.NEVER;
      }
      const date = new Date(`${value}T${edge === "start" ? "00:00:00" : "23:59:59"}+01:00`);
      if (Number.isNaN(date.getTime())) {
        context.addIssue({ code: "custom", message: "invalid date" });
        return z.NEVER;
      }
      return date;
    });
}

// A list of identifiers sent as repeated fields (several media pickers values, selected products…).
export function idList(formData: FormData, name: string): string[] {
  return formData.getAll(name).filter((value): value is string => typeof value === "string" && value !== "");
}

// Date of an instant as `YYYY-MM-DD` in the shop's time zone, for `<input type="date">`.
export function toDateInput(date: Date | null): string {
  return date ? new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10) : "";
}
