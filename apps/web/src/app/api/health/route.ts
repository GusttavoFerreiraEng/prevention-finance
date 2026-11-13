import { authURL, financeURL } from "@/lib/server";
export async function GET() {
  const services = await Promise.allSettled(
    [authURL, financeURL].map(async (base) => {
      const r = await fetch(base + "/health", {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      return r.ok;
    }),
  );
  const ready = services.every((s) => s.status === "fulfilled" && s.value);
  return Response.json(
    { status: ready ? "ok" : "unavailable" },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
