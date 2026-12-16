import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { storageDirectories } from "./storage-directories";

describe("storageDirectories [BO-06.5]", () => {
  it("uses separate defaults in development", () => {
    const { publicDirectory, privateDirectory } = storageDirectories({});
    expect(publicDirectory).toBe(resolve(".data/uploads"));
    expect(privateDirectory).toBe(resolve(".data/private-uploads"));
  });

  it("refuses the same directory, or one nested in the other", () => {
    expect(() => storageDirectories({ STORAGE_LOCAL_DIR: "/srv/media", STORAGE_PRIVATE_DIR: "/srv/media" })).toThrow(/distinct/);
    expect(() => storageDirectories({ STORAGE_LOCAL_DIR: "/srv/media", STORAGE_PRIVATE_DIR: "/srv/media/private" })).toThrow(/distinct/);
    expect(() => storageDirectories({ STORAGE_LOCAL_DIR: "/srv/media/public", STORAGE_PRIVATE_DIR: "/srv/media" })).toThrow(/distinct/);
    expect(() => storageDirectories({ STORAGE_LOCAL_DIR: "/srv/media", STORAGE_PRIVATE_DIR: "/srv/media-private" })).not.toThrow();
  });

  it("requires an absolute private path in production", () => {
    expect(() => storageDirectories({ NODE_ENV: "production", STORAGE_LOCAL_DIR: "/srv/media", STORAGE_PRIVATE_DIR: "private" })).toThrow(/absolute/);
    expect(() => storageDirectories({ NODE_ENV: "production", STORAGE_LOCAL_DIR: "/srv/media" })).toThrow(/absolute/);
    expect(() => storageDirectories({ NODE_ENV: "production", STORAGE_LOCAL_DIR: "/srv/media", STORAGE_PRIVATE_DIR: "/srv/private" })).not.toThrow();
    // `next build` imports the modules without starting the server.
    expect(() => storageDirectories({ NODE_ENV: "production", NEXT_PHASE: "phase-production-build" })).not.toThrow();
  });
});
