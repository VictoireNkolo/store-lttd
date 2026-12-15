import { purgeAuditLogRoute } from "@/modules/audit/adapters/in/next/scheduled-tasks";

export const dynamic = "force-dynamic";

export const POST = purgeAuditLogRoute;
