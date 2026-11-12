import 'server-only';
import { NextRequest } from 'next/server';
import { financeFetch } from './server';
import { unsafeOrigin } from './request-security';

export async function financeProxy(req: NextRequest, path: string) {
  if (unsafeOrigin(req)) return Response.json({ error: 'Origem da requisição não permitida.' }, { status: 403 });
  const allowed = /^(accounts(?:\/[0-9a-f-]{36}(?:\/archive)?)?|categories(?:\/[0-9a-f-]{36})?|transactions(?:\/[0-9a-f-]{36})?|transfers|dashboard\/summary)$/i;
  if (!allowed.test(path)) return Response.json({ error: 'Rota não encontrada.' }, { status: 404 });
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return new Response(null, { status: 405 });
  const headers = new Headers({ 'Content-Type': 'application/json' });
  const key = req.headers.get('Idempotency-Key');
  if (key) headers.set('Idempotency-Key', key);
  return financeFetch(`/api/v1/${path}${req.nextUrl.search}`, {
    method: req.method, headers,
    ...(['POST', 'PATCH'].includes(req.method) ? { body: await req.text() } : {}),
  });
}
