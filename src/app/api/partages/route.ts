import { recordShareRoute } from "@/modules/social/adapters/in/next/social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = recordShareRoute;
