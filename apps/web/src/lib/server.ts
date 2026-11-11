import 'server-only';

import { cookies } from 'next/headers';

export const authURL = process.env.AUTH_API_URL ?? 'http://localhost:5000';
export const financeURL =
  process.env.FINANCE_API_URL ?? 'http://localhost:8081';

export async function token() {
  return (await cookies()).get('jwt')?.value ?? '';
}

export async function financeFetch(path: string, init: RequestInit = {}) {
  const jwt = await token();

  if (!jwt) {
    return new Response(JSON.stringify({ error: 'Não autenticado' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return fetch(`${financeURL}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      ...init.headers,
      Authorization: `Bearer ${jwt}`,
    },
  });
}
