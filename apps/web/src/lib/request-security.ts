import "server-only";
import { NextRequest } from "next/server";

// Cookies de sessão só podem modificar dados a partir da própria aplicação.
export function unsafeOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return false;
  if (req.headers.get("sec-fetch-site") === "cross-site") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false; // Clientes de integração sem Origin continuam suportados.
  try {
    if (process.env.PUBLIC_BASE_URL)
      return (
        new URL(origin).origin !== new URL(process.env.PUBLIC_BASE_URL).origin
      );
    const host = new URL(origin).host;
    const forwarded = req.headers.get("x-forwarded-host")?.split(",")[0].trim();
    return host !== req.headers.get("host") && host !== forwarded;
  } catch {
    return true;
  }
}
