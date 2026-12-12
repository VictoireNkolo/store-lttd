import { z } from "zod";
import { CONTACT_LIMITS } from "../../application/contact-message";

// Shared by the form (client-side validation) and by POST /api/contact (the server never trusts the form).
export const contactMessageSchema = z.object({
  name: z.string().trim().min(CONTACT_LIMITS.nameMin).max(CONTACT_LIMITS.nameMax),
  subject: z.string().trim().min(1).max(CONTACT_LIMITS.subjectMax),
  message: z.string().trim().min(CONTACT_LIMITS.messageMin).max(CONTACT_LIMITS.messageMax),
  source: z.string().trim().max(60).regex(/^[a-z0-9-]*$/).default("contact"),
  idempotencyKey: z.string().min(8).max(64).regex(/^[A-Za-z0-9-]+$/),
  // Hidden field of the form ("website"): only robots fill it.
  website: z.string().max(200).default(""),
});

export type ContactMessageForm = z.infer<typeof contactMessageSchema>;

export const messageFilterSchema = z.object({
  status: z.enum(["submitted", "handled", "archived"]).optional(),
  subject: z.string().trim().max(80).optional(),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).catch(1).default(1),
});
