import { NextRequest, NextResponse } from 'next/server';
import { authURL } from '@/lib/server';

export async function POST(req: NextRequest) {
  const jwt = req.cookies.get('jwt')?.value;
  const refresh = req.cookies.get('refreshToken')?.value;
  const cookieHeader = [
    jwt ? `jwt=${jwt}` : '',
    refresh ? `refreshToken=${refresh}` : '',
  ]
    .filter(Boolean)
    .join('; ');

  try {
    await fetch(`${authURL}/api/v1/Auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
      },
      cache: 'no-store',
    });
  } catch {
    // Os cookies locais são limpos mesmo se a Auth API estiver indisponível.
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete('jwt');
  response.cookies.delete('refreshToken');
  return response;
}
