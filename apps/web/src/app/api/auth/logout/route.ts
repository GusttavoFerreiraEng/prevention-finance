import { NextRequest } from 'next/server';
import { authProxy } from '@/lib/auth-proxy';

export async function POST(req: NextRequest) {
  // Só confirma a saída depois da revogação no servidor. Falhas permitem tentar novamente.
  return authProxy(req, 'logout', true);
}
