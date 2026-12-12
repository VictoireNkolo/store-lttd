import "server-only";
import { NextResponse } from "next/server";
import { contact, settings } from "@/composition-root";
import { readRequestContext } from "@/shared/http/request-context";
import { isSameOrigin } from "@/shared/http/same-origin";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { contactMessageSchema } from "../contact-schemas";

const STATUS_BY_CODE: Record<string, number> = {
  CONTACT_RATE_LIMITED: 429,
  CONTACT_WHATSAPP_NOT_CONFIGURED: 503,
  CONTACT_INVALID_MESSAGE: 422,
};

function failure(status: number, code: string): NextResponse {
  return NextResponse.json({ code }, { status, headers: { "Cache-Control": "no-store" } });
}

// POST /api/contact (docs/front-office/07 §6): records the message, then answers with what the browser needs to open
// WhatsApp. The browser opens WhatsApp only after this answer: the site never assumes the message was sent.
export async function submitContactRoute(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) return failure(403, "FORBIDDEN_ORIGIN");
  // The middleware only guards the storefront pages: the public endpoint checks the maintenance mode itself.
  if ((await settings.reader.get("maintenance")).active) return failure(503, "MAINTENANCE");

  const parsed = contactMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(422, "CONTACT_INVALID_MESSAGE");

  try {
    const { ip } = await readRequestContext();
    const { website, ...fields } = parsed.data;
    const result = await contact.submit({ ...fields, honeypot: website, clientIp: ip });
    return NextResponse.json(
      { reference: result.reference, whatsAppMessage: result.whatsAppMessage, whatsAppUrl: result.whatsAppUrl, whatsAppWebUrl: result.whatsAppWebUrl },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof DomainError && error.code in STATUS_BY_CODE) return failure(STATUS_BY_CODE[error.code] ?? 400, error.code);
    logger.error({ err: error }, "contact submission failed");
    return failure(500, "UNEXPECTED");
  }
}
