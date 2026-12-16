import { isAbsolute, relative, resolve } from "node:path";

type Env = Record<string, string | undefined>;

const DEFAULT_PUBLIC = ".data/uploads";
const DEFAULT_PRIVATE = ".data/private-uploads";

const inside = (parent: string, child: string) => {
  const path = relative(parent, child);
  return path === "" || (!path.startsWith("..") && !isAbsolute(path));
};

// Directories of the media files. The private one (image-rights PDFs) must not be the public one, nor sit inside it or
// contain it, and in production it must be an absolute path (a relative one lands in the deployment folder and is erased by
// the next deployment). Fails at start-up rather than writing private files where the public route could read them.
export function storageDirectories(env: Env): { publicDirectory: string; privateDirectory: string } {
  const publicSetting = env.STORAGE_LOCAL_DIR ?? DEFAULT_PUBLIC;
  const privateSetting = env.STORAGE_PRIVATE_DIR ?? DEFAULT_PRIVATE;
  // Not while Next builds (it imports the modules without running the server): the check is for the server that starts.
  const building = env.NEXT_PHASE === "phase-production-build";
  if (env.NODE_ENV === "production" && !building && !isAbsolute(privateSetting)) throw new Error("STORAGE_PRIVATE_DIR must be an absolute path in production.");

  const publicDirectory = resolve(publicSetting);
  const privateDirectory = resolve(privateSetting);
  if (inside(publicDirectory, privateDirectory) || inside(privateDirectory, publicDirectory)) {
    throw new Error("STORAGE_PRIVATE_DIR must be a directory of its own, distinct from STORAGE_LOCAL_DIR and not nested in it.");
  }
  return { publicDirectory, privateDirectory };
}
