export class BodyTooLarge extends Error {
  constructor(readonly limit: number) {
    super(`Request body over ${limit} bytes.`);
  }
}

// Reads a request body up to `limit` bytes and cancels the stream beyond: a chunked upload without
// Content-Length (or with a false one) can never make the server buffer more than the limit.
export async function readLimitedBody(body: ReadableStream<Uint8Array> | null, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new BodyTooLarge(limit);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  // The copy is the only buffer kept: the chunks can be collected before the form is parsed.
  chunks.length = 0;
  return bytes;
}

// Multipart form of a request, parsed only once its body is known to fit within `limit` (declared or not).
export async function readLimitedFormData(request: Request, limit: number): Promise<FormData> {
  if (Number(request.headers.get("content-length") ?? "0") > limit) throw new BodyTooLarge(limit);
  const bytes = await readLimitedBody(request.body, limit);
  return new Response(bytes, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
}
