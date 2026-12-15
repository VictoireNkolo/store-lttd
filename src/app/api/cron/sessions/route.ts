import { purgeExpiredCredentialsRoute } from "@/modules/identity/adapters/in/next/scheduled-tasks";

export const dynamic = "force-dynamic";

export const POST = purgeExpiredCredentialsRoute;
