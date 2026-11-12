import 'server-only';
import { cookies } from 'next/headers';

export const authURL = process.env.AUTH_API_URL ?? 'http://localhost:5000';
export const financeURL = process.env.FINANCE_API_URL ?? 'http://localhost:8081';

export async function token() {
  return (await cookies()).get('jwt')?.value ?? '';
}

export async function financeFetch(path: string, init: RequestInit = {}) {
  const jwt = await token();
  if (!jwt) return Response.json({ error: 'Não autenticado' }, { status: 401 });
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${jwt}`);
  try {
    const upstream = await fetch(`${financeURL}${path}`, {
      ...init, cache: 'no-store', headers, signal: AbortSignal.timeout(12000),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json({ error: 'Serviço financeiro indisponível. Tente novamente.' }, { status: 503 });
  }
}
