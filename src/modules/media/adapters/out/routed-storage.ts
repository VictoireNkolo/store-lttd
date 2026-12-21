import { PRIVATE_KEY_PREFIX } from "../../application/media-files";
import type { Storage } from "../../ports/storage";

// Sends the keys of the private folders to a second directory, outside the one that the public route reads: a file
// of a private folder is not reachable through /medias even when its identifier is known.
export class RoutedStorage implements Storage {
  constructor(
    private readonly publicStorage: Storage,
    private readonly privateStorage: Storage,
  ) {}

  put(key: string, bytes: Uint8Array): Promise<void> {
    const [storage, path] = this.route(key);
    return storage.put(path, bytes);
  }

  create(key: string, bytes: Uint8Array): Promise<boolean> {
    const [storage, path] = this.route(key);
    return storage.create(path, bytes);
  }

  get(key: string): Promise<Uint8Array | null> {
    const [storage, path] = this.route(key);
    return storage.get(path);
  }

  exists(key: string): Promise<boolean> {
    const [storage, path] = this.route(key);
    return storage.exists(path);
  }

  async remove(keys: string[]): Promise<void> {
    const privateKeys = keys.filter((key) => key.startsWith(PRIVATE_KEY_PREFIX)).map((key) => key.slice(PRIVATE_KEY_PREFIX.length));
    await this.publicStorage.remove(keys.filter((key) => !key.startsWith(PRIVATE_KEY_PREFIX)));
    await this.privateStorage.remove(privateKeys);
  }

  private route(key: string): [Storage, string] {
    return key.startsWith(PRIVATE_KEY_PREFIX) ? [this.privateStorage, key.slice(PRIVATE_KEY_PREFIX.length)] : [this.publicStorage, key];
  }
}
