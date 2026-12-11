import pino from "pino";

// Technical log only; the business activity log is the audit module.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: ["password", "*.password", "passwordHash", "*.passwordHash", "token", "*.token", "authorization", "cookie", "*.email", "*.phone"],
    censor: "[redacted]",
  },
});
