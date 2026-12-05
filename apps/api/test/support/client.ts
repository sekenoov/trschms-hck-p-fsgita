import type { FastifyInstance } from "fastify";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export class ApiClient {
  token?: string;
  user?: { id: string; name: string };

  constructor(private readonly app: FastifyInstance) {}

  async call(method: Method, url: string, payload?: unknown) {
    const response = await this.app.inject({
      method,
      url,
      payload: payload as object | undefined,
      headers: this.token ? { authorization: `Bearer ${this.token}` } : {},
    });
    const body = response.body ? JSON.parse(response.body) : undefined;
    return { status: response.statusCode, body, raw: response.body };
  }

  async register(name: string): Promise<this> {
    const email = `user-${Math.random().toString(36).slice(2)}@test.kz`;
    const { body } = await this.call("POST", "/auth/register", { email, password: "snowflake-2026", name });
    this.token = body.token;
    this.user = body.user;
    return this;
  }

  get id(): string {
    return this.user!.id;
  }
}
