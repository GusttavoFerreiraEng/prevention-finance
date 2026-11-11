import { NextRequest } from 'next/server';
import { financeFetch } from '@/lib/server';

export async function GET() {
  return financeFetch('/api/v1/transactions');
}

export async function POST(req: NextRequest) {
  return financeFetch('/api/v1/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: await req.text(),
  });
}
