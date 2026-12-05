import { createHmac, timingSafeEqual } from "node:crypto";

export class LinkTokens {
  private static readonly TTL_MS = 30 * 60_000;
  private static readonly SIGNATURE_LENGTH = 16;

  constructor(
    private readonly secret: string,
    private readonly clock: () => number = Date.now,
  ) {}

  issue(userId: string): string {
    const payload = `${userId.replaceAll("-", "")}${this.clock().toString(36)}`;
    return `${payload}${this.sign(payload)}`;
  }

  verify(token: string): string | null {
    if (!/^[0-9a-f]{32}[0-9a-z]+$/.test(token) || token.length <= 32 + LinkTokens.SIGNATURE_LENGTH) return null;
    const payload = token.slice(0, -LinkTokens.SIGNATURE_LENGTH);
    const signature = Buffer.from(token.slice(-LinkTokens.SIGNATURE_LENGTH));
    const expected = Buffer.from(this.sign(payload));
    if (!timingSafeEqual(signature, expected)) return null;
    const issuedAt = parseInt(payload.slice(32), 36);
    if (!Number.isFinite(issuedAt) || this.clock() - issuedAt > LinkTokens.TTL_MS) return null;
    const hex = payload.slice(0, 32);
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  private sign(payload: string): string {
    return createHmac("sha256", this.secret)
      .update(payload)
      .digest("base64url")
      .replace(/[^0-9a-z]/gi, "")
      .toLowerCase()
      .slice(0, LinkTokens.SIGNATURE_LENGTH);
  }
}
