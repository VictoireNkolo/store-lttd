import { expireOrdersRoute } from "@/modules/orders/adapters/in/next/scheduled-tasks";

export const dynamic = "force-dynamic";

export const POST = expireOrdersRoute;
