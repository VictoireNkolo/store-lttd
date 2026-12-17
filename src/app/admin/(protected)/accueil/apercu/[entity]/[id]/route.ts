import { NextResponse } from "next/server";
import { storefront } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { appOrigin } from "@/shared/http/app-origin";
import { previewSecret } from "@/shared/http/preview-secret";
import { signPreviewToken } from "@/shared/kernel/preview-token";

const PREVIEWABLE = { slide: (id: string) => storefront.preview.slide(id), banner: (id: string) => storefront.preview.banner(id) } as const;

function isPreviewable(entity: string): entity is keyof typeof PREVIEWABLE {
  return Object.hasOwn(PREVIEWABLE, entity);
}

// Opens the storefront preview of a home slide or a banner, whatever its status or period (decision of 17 Dec 2026):
// checks the right to read the home, then redirects to the signed link, valid 15 minutes, that visitors cannot guess.
export async function GET(_request: Request, { params }: { params: Promise<{ entity: string; id: string }> }) {
  await requireAdminPermission("home", "read");
  const { entity, id } = await params;
  if (!isPreviewable(entity)) return new NextResponse(null, { status: 404 });
  const secret = previewSecret();
  if (!secret) return new NextResponse(null, { status: 503 });
  if (!(await PREVIEWABLE[entity](id))) return new NextResponse(null, { status: 404 });

  const token = signPreviewToken({ kind: entity, id }, secret, new Date());
  return NextResponse.redirect(new URL(`/apercu/accueil/${token}`, appOrigin()), 302);
}
