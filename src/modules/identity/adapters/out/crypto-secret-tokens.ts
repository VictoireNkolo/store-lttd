import { createHash, randomBytes } from "node:crypto";
import type { SecretToken, SecretTokens } from "../../ports/secret-tokens";

export class CryptoSecretTokens implements SecretTokens {
  generate(): SecretToken {
    const token = randomBytes(32).toString("base64url");
    return { token, hash: this.hash(token) };
  }

  hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
