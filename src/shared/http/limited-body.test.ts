import { describe, expect, it } from "vitest";
import { BodyTooLarge, readLimitedBody, readLimitedFormData } from "./limited-body";

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

describe("readLimitedBody", () => {
  it("reads a body within the limit, chunk after chunk", async () => {
    const body = await readLimitedBody(streamOf([new Uint8Array([1, 2]), new Uint8Array([3])]), 3);

    expect([...body]).toEqual([1, 2, 3]);
  });

  it("[BO-07.6] stops reading as soon as the body goes over the limit, whatever Content-Length says", async () => {
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(1024));
      },
    });

    await expect(readLimitedBody(endless, 4096)).rejects.toBeInstanceOf(BodyTooLarge);
    expect(pulled).toBeLessThanOrEqual(6);
  });

  it("reads an absent body as empty", async () => {
    expect((await readLimitedBody(null, 10)).length).toBe(0);
  });
});

describe("readLimitedFormData", () => {
  const upload = (form: FormData) => new Request("http://localhost/api/media", { method: "POST", body: form });

  it("reads a multipart form within the limit", async () => {
    const form = new FormData();
    form.set("alt", "Logo");
    form.set("file", new File([new Uint8Array(10)], "logo.png", { type: "image/png" }));

    const read = await readLimitedFormData(upload(form), 10_000);

    expect(read.get("alt")).toBe("Logo");
    expect((read.get("file") as File).size).toBe(10);
  });

  it("[BO-07.6] refuses a streamed body over the limit that declares no Content-Length", async () => {
    const chunk = new TextEncoder().encode("x".repeat(1024));
    const body = new ReadableStream<Uint8Array>({ pull: (controller) => controller.enqueue(chunk) });
    const request = new Request("http://localhost/api/media", { method: "POST", body, headers: { "content-type": "multipart/form-data; boundary=x" }, duplex: "half" } as RequestInit);

    expect(request.headers.get("content-length")).toBeNull();
    await expect(readLimitedFormData(request, 4096)).rejects.toBeInstanceOf(BodyTooLarge);
  });
});
