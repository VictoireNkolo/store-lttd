import { submitContactRoute } from "@/modules/contact/adapters/in/next/contact-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = submitContactRoute;
