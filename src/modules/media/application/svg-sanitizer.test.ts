import { describe, expect, it } from "vitest";
import { UnsafeSvg } from "./media-errors";
import { sanitizeSvg, svgDimensions } from "./svg-sanitizer";

const wrap = (inner: string, attributes = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 20"${attributes}>${inner}</svg>`;

describe("[BO-07.6] SVG sanitizer", () => {
  it("keeps a plain logo", () => {
    const logo = wrap('<g id="a"><path d="M0,0L10,10" fill="#FCD116" fill-rule="evenodd"/><circle cx="1" cy="1" r="1"/></g>');
    expect(sanitizeSvg(logo)).toBe(logo);
  });

  it("drops scripts, with their content", () => {
    const clean = sanitizeSvg(wrap('<script>alert(1)</script><path d="M0,0"/>'));
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("alert");
    expect(clean).toContain("<path");
  });

  it("drops foreign objects, images, iframes and animations", () => {
    const clean = sanitizeSvg(
      wrap('<foreignObject><div onclick="x()">hi</div></foreignObject><image href="https://evil.test/a.png"/><animate attributeName="href" to="javascript:alert(1)"/><set to="1"/><path d="M0"/>'),
    );
    expect(clean).toBe(wrap('<path d="M0"/>'));
  });

  it("drops event handlers and unknown attributes", () => {
    const clean = sanitizeSvg(wrap('<path d="M0" onclick="alert(1)" onmouseover=alert(1) data-name="Tracé" xmlns:c2pa="http://c2pa.org/manifest" foo="bar"/>'));
    expect(clean).toBe(wrap('<path d="M0" data-name="Tracé"/>'));
  });

  it("drops script URLs, including obfuscated ones", () => {
    const clean = sanitizeSvg(wrap('<use href="javascript:alert(1)"/><use xlink:href="jav&#x09;ascript:alert(1)"/><a href="javascript:alert(1)"><path d="M0"/></a><path d="M1" fill="url(javascript:alert(1))"/>'));
    expect(clean).not.toMatch(/javascript/i);
    expect(clean).not.toContain("<a");
  });

  it("only keeps references to elements of the same document", () => {
    const clean = sanitizeSvg(wrap('<use href="#a"/><use href="https://evil.test/x.svg#a"/><rect fill="url(#g)"/><rect fill="url(https://evil.test/x)"/>'));
    expect(clean).toContain('href="#a"');
    expect(clean).toContain('fill="url(#g)"');
    expect(clean).not.toContain("evil.test");
  });

  it("drops style blocks and dangerous inline styles", () => {
    const clean = sanitizeSvg(wrap('<style>@import url(https://evil.test/a.css);</style><path d="M0" style="fill:red;background:url(https://evil.test/x)"/><path d="M1" style="fill:blue"/>'));
    expect(clean).not.toContain("<style");
    expect(clean).not.toContain("evil.test");
    expect(clean).toContain('style="fill:blue"');
  });

  it("refuses entity declarations (XXE, billion laughs)", () => {
    expect(() => sanitizeSvg('<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "x">]><svg xmlns="http://www.w3.org/2000/svg">&a;</svg>')).toThrow(UnsafeSvg);
  });

  it("refuses a document that is not an SVG or is malformed", () => {
    expect(() => sanitizeSvg("<html><svg></svg></html>")).toThrow(UnsafeSvg);
    expect(() => sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>')).toThrow(UnsafeSvg);
    expect(() => sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><g>')).toThrow(UnsafeSvg);
    expect(() => sanitizeSvg("not xml at all")).toThrow(UnsafeSvg);
    expect(() => sanitizeSvg('<svg></svg><svg></svg>')).toThrow(UnsafeSvg);
  });

  it("escapes text content", () => {
    expect(sanitizeSvg(wrap("<title>A &amp; B</title>"))).toContain("<title>A &amp; B</title>");
    expect(() => sanitizeSvg(wrap("<title>&unknown;</title>"))).toThrow(UnsafeSvg);
  });
});

describe("SVG dimensions", () => {
  it("reads the viewBox first, then width and height", () => {
    expect(svgDimensions(wrap(""))).toEqual({ width: 10, height: 20 });
    expect(svgDimensions('<svg width="148.224" height="39.766"></svg>')).toEqual({ width: 148, height: 40 });
    expect(svgDimensions("<svg></svg>")).toBeNull();
  });
});
