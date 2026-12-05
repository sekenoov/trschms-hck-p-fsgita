import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../http/app-error.js";
import type { SessionStore } from "./session-store.js";

export class Authenticator {
  static readonly COOKIE = "sid";

  constructor(
    private readonly sessions: SessionStore,
    private readonly secureCookies: boolean,
  ) {}

  async userId(request: FastifyRequest): Promise<string> {
    const token = this.token(request);
    const userId = token ? await this.sessions.resolve(token) : null;
    if (!userId) throw AppError.unauthorized();
    return userId;
  }

  async signIn(reply: FastifyReply, userId: string): Promise<string> {
    const token = await this.sessions.create(userId);
    reply.setCookie(Authenticator.COOKIE, token, {
      httpOnly: true,
      path: "/",
      sameSite: this.secureCookies ? "none" : "lax",
      secure: this.secureCookies,
      maxAge: 30 * 86_400,
    });
    return token;
  }

  async signOut(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = this.token(request);
    if (token) await this.sessions.revoke(token);
    reply.clearCookie(Authenticator.COOKIE, { path: "/" });
  }

  private token(request: FastifyRequest): string | undefined {
    const header = request.headers.authorization;
    if (header?.startsWith("Bearer ")) return header.slice(7);
    return request.cookies[Authenticator.COOKIE];
  }
}
