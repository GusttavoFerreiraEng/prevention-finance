import { authURL } from "@/lib/server";
export async function GET() {
  try {
    const result = await fetch(`${authURL}/api/v1/auth/providers`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    return new Response(await result.text(), {
      status: result.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "Serviço de autenticação indisponível." },
      { status: 503 },
    );
  }
}
