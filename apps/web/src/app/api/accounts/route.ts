import { NextRequest } from 'next/server';
import { financeProxy } from '@/lib/finance-proxy';
export async function GET(req: NextRequest) { return financeProxy(req, 'accounts'); }
export async function POST(req: NextRequest) { return financeProxy(req, 'accounts'); }
