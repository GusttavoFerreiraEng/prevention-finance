import { NextRequest, NextResponse } from 'next/server';
import { authProxy } from '@/lib/auth-proxy';

type Context = { params: Promise<{ action: string }> };
const publicActions = new Set(['register', 'confirm-email', 'resend-confirmation', 'forgot-password', 'reset-password']);
const sessionActions = new Set(['refresh', 'change-password', 'logout-all']);

export async function POST(req: NextRequest, context: Context) {
  const { action } = await context.params;
  if (!publicActions.has(action) && !sessionActions.has(action)) {
    return NextResponse.json({ error: 'Rota não encontrada' }, { status: 404 });
  }
  return authProxy(req, action, sessionActions.has(action));
}

export async function GET(req: NextRequest, context: Context) {
  const { action } = await context.params;
  if (action !== 'profile') return NextResponse.json({ error: 'Rota não encontrada' }, { status: 404 });
  return authProxy(req, 'perfil', true);
}
