import { expect, type APIResponse, type Page } from "@playwright/test";

export type CapturedAction = { url: string; headers: Record<string, string>; body: Buffer };

// Captures the Server Action that `trigger` sends from `page` and aborts it, so it never runs with that page's session.
export async function captureServerAction(page: Page, trigger: () => Promise<void>): Promise<CapturedAction> {
  let captured: CapturedAction | null = null;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    captured = { url: request.url(), headers: request.headers(), body: request.postDataBuffer() ?? Buffer.alloc(0) };
    await route.abort();
  });
  await trigger();
  await expect.poll(() => captured !== null).toBe(true);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  return captured as unknown as CapturedAction;
}

// Sends the captured action again with the session of `page`: the server alone decides whether it is allowed.
export function replayServerAction(page: Page, action: CapturedAction): Promise<APIResponse> {
  return page.request.post(action.url, {
    headers: { "next-action": action.headers["next-action"] ?? "", "content-type": action.headers["content-type"] ?? "", origin: new URL(action.url).origin },
    data: action.body,
  });
}
