import { NextRequest } from 'next/server';
import { financeFetch } from '@/lib/server';

export async function GET() {
  return financeFetch('/api/v1/accounts');
}

export async function POST(req: NextRequest) {
  return financeFetch('/api/v1/accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: await req.text(),
  });
}
