import { NextRequest } from 'next/server';
import { authProxy } from '@/lib/auth-proxy';

export async function POST(req: NextRequest) {
  return authProxy(req, 'login');
}
