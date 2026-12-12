import { describe, expect, it } from "vitest";
import { fakePng } from "../testing/in-memory-media";
import { detectFileType } from "./file-signature";
import { EmptyUpload, MediaTooLarge, UnsupportedMediaType, UnsupportedMediaTypeForFolder } from "./media-errors";
import { MAX_UPLOAD_BYTES, checkUpload, displayName } from "./upload-policy";

const text = (value: string) => new TextEncoder().encode(value);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
const pdf = text("%PDF-1.7\n1 0 obj");
const svg = text('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>');

describe("[BO-07.6] file signature", () => {
  it("recognises the allowed types from their content", () => {
    expect(detectFileType(jpeg)?.mime).toBe("image/jpeg");
    expect(detectFileType(fakePng(10, 10))?.mime).toBe("image/png");
    expect(detectFileType(webp)?.mime).toBe("image/webp");
    expect(detectFileType(pdf)?.mime).toBe("application/pdf");
    expect(detectFileType(svg)?.mime).toBe("image/svg+xml");
  });

  it("refuses a file whatever its name when the content is something else", () => {
    expect(detectFileType(text("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(detectFileType(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
    expect(detectFileType(text("GIF89a"))).toBeNull();
    expect(detectFileType(text("RIFF....WAVE"))).toBeNull();
  });

  it("does not take an HTML page that merely mentions <svg> later for an SVG", () => {
    expect(detectFileType(text("<html><body><svg></svg></body></html>"))).toBeNull();
  });
});

describe("[BO-07.6] upload policy", () => {
  it("refuses an empty file", () => {
    expect(() => checkUpload(new Uint8Array(), "products")).toThrow(EmptyUpload);
  });

  it("refuses a file larger than 5 MB, even with a valid signature", () => {
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(jpeg);
    expect(() => checkUpload(big, "products")).toThrow(MediaTooLarge);
  });

  it("accepts a file of exactly 5 MB", () => {
    const edge = new Uint8Array(MAX_UPLOAD_BYTES);
    edge.set(jpeg);
    expect(checkUpload(edge, "products").mime).toBe("image/jpeg");
  });

  it("refuses a type that is not allowed", () => {
    expect(() => checkUpload(text("MZ executable"), "products")).toThrow(UnsupportedMediaType);
  });

  it("allows SVG for logos only and PDF in the other folder only", () => {
    expect(checkUpload(svg, "brand").kind).toBe("svg");
    expect(checkUpload(svg, "partners").kind).toBe("svg");
    expect(() => checkUpload(svg, "products")).toThrow(UnsupportedMediaTypeForFolder);
    expect(checkUpload(pdf, "other").kind).toBe("pdf");
    expect(() => checkUpload(pdf, "brand")).toThrow(UnsupportedMediaTypeForFolder);
  });
});

describe("display name", () => {
  it("keeps only the file name, without path or control characters", () => {
    expect(displayName("..\\..\\etc/passwd")).toBe("passwd");
    expect(displayName("photo\u0000.png")).toBe("photo.png");
    expect(displayName("   ")).toBe("fichier");
  });
});
