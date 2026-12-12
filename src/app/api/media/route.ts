import { listMediaRoute, uploadMediaRoute } from "@/modules/media/adapters/in/next/media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = listMediaRoute;
export const POST = uploadMediaRoute;
