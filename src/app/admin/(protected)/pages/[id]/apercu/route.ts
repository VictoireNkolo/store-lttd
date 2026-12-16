import { NextResponse } from "next/server";
import { pages } from "@/composition-root";
import { previewSubjectId } from "@/modules/content/application/page-preview";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { appOrigin } from "@/shared/http/app-origin";
import { previewSecret } from "@/shared/http/preview-secret";
import { signPreviewToken } from "@/shared/kernel/preview-token";

// Opens the storefront preview of a page, or of one of its versions (BO-03.5, BO-07.1): checks the right to read pages,
// then redirects to the signed link, valid 15 minutes, that the visitors cannot guess.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdminPermission("pages", "read");
  const { id } = await params;
  const versionId = new URL(request.url).searchParams.get("version") ?? undefined;
  const secret = previewSecret();
  if (!secret) return new NextResponse(null, { status: 503 });

  const subject = previewSubjectId(id, versionId);
  if (!(await pages.preview.execute(subject))) return new NextResponse(null, { status: 404 });

  const token = signPreviewToken({ kind: "page", id: subject }, secret, new Date());
  return NextResponse.redirect(new URL(`/apercu/page/${token}`, appOrigin()), 302);
}
