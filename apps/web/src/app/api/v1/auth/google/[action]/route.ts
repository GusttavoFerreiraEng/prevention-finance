import { NextRequest, NextResponse } from "next/server";
import { authURL } from "@/lib/server";
import { unsafeOrigin } from "@/lib/request-security";
import { authHeaders } from "@/lib/auth-headers";

type Context = { params: Promise<{ action: string }> };
async function proxy(req: NextRequest, context: Context) {
  const { action } = await context.params;
  if (
    !(
      req.method === "GET" ? ["login", "callback", "pending"] : ["link"]
    ).includes(action)
  )
    return new NextResponse(null, { status: 404 });
  if (unsafeOrigin(req))
    return NextResponse.json(
      { error: "Origem da requisição não permitida." },
      { status: 403 },
    );
  const headers = authHeaders(req);
  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("Cookie", cookie);
  const jwt = req.cookies.get("jwt")?.value;
  if (jwt) headers.set("Authorization", `Bearer ${jwt}`);
  try {
    const response = await fetch(
      `${authURL}/api/v1/auth/google/${action}${req.nextUrl.search}`,
      {
        method: req.method,
        headers,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
        ...(req.method === "POST" ? { body: await req.text() } : {}),
      },
    );
    const result = new NextResponse(await response.text(), {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store",
        ...(response.headers.get("Location")
          ? { Location: response.headers.get("Location")! }
          : {}),
      },
    });
    // Cookies transitórios OIDC pertencem ao domínio público do frontend. Nenhum token vai para URLs/JS.
    for (const value of response.headers.getSetCookie())
      result.headers.append("Set-Cookie", value);
    return result;
  } catch {
    return NextResponse.json(
      { error: "Não foi possível conectar ao serviço de autenticação." },
      { status: 503 },
    );
  }
}
export { proxy as GET, proxy as POST };
