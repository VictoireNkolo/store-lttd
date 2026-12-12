// Mailpit (Laragon, development only) exposes received e-mails on http://localhost:8025.
const MAILPIT_API = process.env.MAILPIT_API ?? "http://localhost:8025/api/v1";

export async function mailpitAvailable(): Promise<boolean> {
  try {
    const response = await fetch(`${MAILPIT_API}/info`, { signal: AbortSignal.timeout(2_000) });
    return response.ok;
  } catch {
    return false;
  }
}

export async function waitForLinkSentTo(recipient: string, pattern: RegExp, timeoutMs = 15_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${recipient}"`)}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const latest = messages[0];
    if (latest) {
      const message = (await (await fetch(`${MAILPIT_API}/message/${latest.ID}`)).json()) as { Text: string };
      const link = message.Text.match(pattern)?.[0];
      if (link) return link;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No e-mail with a matching link reached ${recipient}.`);
}
