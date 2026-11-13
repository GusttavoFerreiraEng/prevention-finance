import "server-only";
import { isIP } from "node:net";
import type { NextRequest } from "next/server";

export function authHeaders(request: NextRequest) {
  const headers = new Headers({ "Content-Type": "application/json" });
  // Em produção apenas o Caddy pode acessar web; ele substitui o X-Forwarded-For recebido.
  const key = process.env.BFF_PROXY_KEY;
  if (process.env.TRUST_PROXY_HEADERS === "true" && key) {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
    if (ip && isIP(ip)) {
      headers.set("X-Prevention-Proxy-Key", key);
      headers.set("X-Prevention-Client-IP", ip);
    }
  }
  return headers;
}
