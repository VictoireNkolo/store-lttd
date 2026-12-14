import { z } from "zod";

// Length and duplicates are enforced by the application service; this only guarantees a string of sane size.
export const popularSearchSchema = z.object({
  term: z.string().max(200),
});
