import { NextRequest, NextResponse } from 'next/server';
import { authURL } from '@/lib/server';

export async function POST(req: NextRequest) {
  const body = await req.text();
  const response = await fetch(`${authURL}/api/v1/Auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    cache: 'no-store',
  }).catch(() => null);

  if (!response) {
    return NextResponse.json(
      { error: 'Auth API indisponível' },
      { status: 503 },
    );
  }

  const payload = await response.text();

  if (!response.ok) {
    return new NextResponse(payload, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const result = NextResponse.json({ ok: true });
  const setCookies = response.headers.getSetCookie();

  // Captura cookies da API C# e os reemite no domínio do frontend.
  for (const header of setCookies) {
    const match = header.match(/^\s*(jwt|refreshToken)=([^;]*)/i);
    if (!match) continue;

    const name = match[1];
    const value = match[2];

    result.cookies.set(name, value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: name === 'jwt' ? 900 : 604800,
    });
  }

  if (!result.cookies.get('jwt')) {
    return NextResponse.json(
      {
        error:
          'Auth API não retornou cookie jwt. Verifique os nomes dos cookies.',
      },
      { status: 502 },
    );
  }

  return result;
}
