import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(256),
  next: z.string().max(512).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().max(254),
});

const newPasswordFields = {
  newPassword: z.string().min(1).max(256),
  confirmation: z.string().max(256),
};

export const resetPasswordSchema = z.object({ token: z.string().min(1).max(256), ...newPasswordFields });

export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(256), ...newPasswordFields });
