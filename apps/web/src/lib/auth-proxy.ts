import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { authURL } from "./server";
import { unsafeOrigin } from "./request-security";
import { authHeaders } from "./auth-headers";

// Somente os cookies de sessão podem atravessar a fronteira entre as APIs e o navegador.
export function copySessionCookies(upstream: Response, result: NextResponse) {
  for (const header of upstream.headers.getSetCookie()) {
    const match = header.match(/^\s*(jwt|refreshToken)=([^;]*)/);
    if (!match) continue;
    const [, name, value] = match;
    const expires = header.match(/;\s*expires=([^;]+)/i)?.[1];
    result.cookies.set(name, value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      ...(expires ? { expires: new Date(expires) } : {}),
      ...(!value ? { maxAge: 0 } : {}),
    });
  }
}

export async function authProxy(
  req: NextRequest,
  action: string,
  session = false,
) {
  if (unsafeOrigin(req))
    return NextResponse.json(
      { error: "Origem da requisição não permitida." },
      { status: 403 },
    );
  const headers = authHeaders(req);
  if (session) {
    const jwt = req.cookies.get("jwt")?.value;
    const refresh = req.cookies.get("refreshToken")?.value;
    const cookie = [jwt && `jwt=${jwt}`, refresh && `refreshToken=${refresh}`]
      .filter(Boolean)
      .join("; ");
    if (cookie) headers.set("Cookie", cookie);
    if (jwt) headers.set("Authorization", `Bearer ${jwt}`);
  }
  try {
    const upstream = await fetch(`${authURL}/api/v1/Auth/${action}`, {
      method: req.method,
      headers,
      ...(req.method === "POST" ? { body: await req.text() } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    // Não encaminhar headers de infraestrutura ou cookies de outros domínios.
    const result = new NextResponse(await upstream.text(), {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
    if (
      (action === "login" || action === "refresh") &&
      upstream.ok &&
      !upstream.headers.getSetCookie().some((value) => /^jwt=./.test(value))
    ) {
      return NextResponse.json(
        { error: "Não foi possível iniciar a sessão." },
        { status: 502 },
      );
    }
    copySessionCookies(upstream, result);
    if (action === "refresh" && [400, 401, 403].includes(upstream.status)) {
      result.cookies.delete("jwt");
      result.cookies.delete("refreshToken");
      return new NextResponse(result.body, {
        status: 401,
        headers: result.headers,
      });
    }
    return result;
  } catch {
    return NextResponse.json(
      { error: "Serviço de autenticação indisponível. Tente novamente." },
      { status: 503 },
    );
  }
}
