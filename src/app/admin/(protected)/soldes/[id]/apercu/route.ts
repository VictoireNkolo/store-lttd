import { NextResponse } from "next/server";
import { campaigns } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { appOrigin } from "@/shared/http/app-origin";
import { previewSecret } from "@/shared/http/preview-secret";
import { signPreviewToken } from "@/shared/kernel/preview-token";

// Opens the storefront preview of a campaign page, whatever its status (decision of 17 Dec 2026): checks the right to
// read campaigns, then redirects to the signed link, valid 15 minutes, that the visitors cannot guess.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdminPermission("campaigns", "read");
  const { id } = await params;
  const secret = previewSecret();
  if (!secret) return new NextResponse(null, { status: 503 });
  if (!(await campaigns.find(id))) return new NextResponse(null, { status: 404 });

  const token = signPreviewToken({ kind: "campaign", id }, secret, new Date());
  return NextResponse.redirect(new URL(`/apercu/campagne/${token}`, appOrigin()), 302);
}
