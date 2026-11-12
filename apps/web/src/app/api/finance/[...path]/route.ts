import { NextRequest } from 'next/server';
import { financeProxy } from '@/lib/finance-proxy';

type Context = { params: Promise<{ path: string[] }> };
async function handle(req: NextRequest, context: Context) {
  return financeProxy(req, (await context.params).path.join('/'));
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
