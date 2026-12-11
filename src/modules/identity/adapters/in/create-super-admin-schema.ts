import { z } from "zod";

export const createSuperAdminSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});

export type CreateSuperAdminInput = z.infer<typeof createSuperAdminSchema>;
