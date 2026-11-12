// Executar no contêiner web, com Mailpit local e RUN_INTEGRATION=1.
// Cria uma conta de teste identificada por integration.*@example.test.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
if (process.env.RUN_INTEGRATION !== '1') throw new Error('Defina RUN_INTEGRATION=1 para criar dados de teste no ambiente local.');
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3000';
const mail = process.env.TEST_MAIL_URL ?? 'http://mailpit:8025';
const email = `integration.${randomUUID()}@example.test`;
const password = `Test-${randomUUID()}!`;
const jar = new Map();
const crossSite = await fetch(base + '/api/finance/accounts', {
  method: 'POST', headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' }, body: '{}',
});
assert.equal(crossSite.status, 403, 'alterações de origem externa devem ser bloqueadas');
async function request(path, method = 'GET', body, expected = 200) {
  const response = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID(), Cookie: [...jar].map(([k,v]) => `${k}=${v}`).join('; ') },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  for (const cookie of response.headers.getSetCookie()) {
    const match = cookie.match(/^([^=]+)=([^;]*)/);
    if (match) { if (match[2]) jar.set(match[1], match[2]); else jar.delete(match[1]); }
  }
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: HTTP ${response.status} ${text.slice(0, 200)}`);
  console.log(`PASS ${method} ${path} ${response.status}`);
  try { return JSON.parse(text); } catch { return text; }
}
async function messageContaining(fragment) {
  for (let attempt = 0; attempt < 15; attempt++) {
    const result = await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    for (const message of result.messages ?? []) {
      const full = await (await fetch(`${mail}/api/v1/message/${message.ID}`)).json();
      if (full.Text?.includes(fragment)) return full.Text;
    }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error('E-mail de teste não chegou ao Mailpit.');
}
for (const path of ['/', '/cadastro', '/confirmar-email', '/recuperar-senha', '/redefinir-senha', '/configuracoes', '/dashboard']) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
}
await request('/api/auth/register', 'POST', { email, password });
const confirmation = await messageContaining('código');
const code = confirmation.match(/\b\d{6}\b/)?.[0];
assert.ok(code, 'código de confirmação ausente');
await request('/api/auth/confirm-email', 'POST', { email, code });
await request('/api/auth/login', 'POST', { email, password });
assert.ok(jar.has('jwt') && jar.has('refreshToken'), 'cookies HttpOnly esperados');
const profile = await request('/api/auth/profile');
assert.equal(profile.email, email);
if (process.env.TEST_FLOW === 'settings') {
  const changedPassword = `Test-${randomUUID()}!`;
  await request('/api/auth/change-password', 'POST', { senhaAtual: password, novaSenha: changedPassword });
  assert.ok(!jar.has('jwt') && !jar.has('refreshToken'), 'troca de senha deve encerrar a sessão local');
  await request('/api/auth/login', 'POST', { email, password: changedPassword });
  await request('/api/auth/logout-all', 'POST');
  assert.ok(!jar.has('jwt') && !jar.has('refreshToken'), 'encerrar sessões deve limpar cookies');
  await request('/api/auth/refresh', 'POST', undefined, 401);
  await request('/api/auth/login', 'POST', { email, password: changedPassword });
  await request('/api/auth/logout', 'POST');
  console.log('PASS configurações: perfil, alteração de senha, revogação de sessões e saída.');
  console.log(`Conta de teste criada: ${email}`);
  process.exit(0);
}
const before = await request('/api/accounts');
await request('/api/accounts', 'POST', { name: 'Saldo inválido', type: 'checking', opening_balance_cents: -1 }, 422);
const after = await request('/api/accounts');
assert.equal(after.accounts.length, before.accounts.length, 'saldo inválido não pode gravar uma conta');
const account = await request('/api/accounts', 'POST', { name: 'Conta de integração', type: 'checking', opening_balance_cents: 10000 }, 201);
await request('/api/transactions', 'POST', { account_id: account.id, kind: 'expense', amount_cents: 2500, description: 'Teste de integração', occurred_on: new Date().toISOString().slice(0, 10) }, 201);
const balances = await request('/api/accounts');
assert.equal(balances.accounts.find(a => a.id === account.id)?.balance_cents, 7500);
const transactions = await request('/api/transactions');
assert.ok(transactions.transactions.some(t => t.account_id === account.id && t.amount_cents === 2500));
// Simula o navegador após expirar o JWT, mantendo o refresh token HttpOnly.
jar.delete('jwt');
await request('/api/accounts', 'GET', undefined, 401);
const refreshCookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
const concurrentRefreshes = await Promise.all([0, 1, 2, 3].map(() => fetch(base + '/api/auth/refresh', {
  method: 'POST', headers: { Cookie: refreshCookie },
})));
assert.ok(concurrentRefreshes.every(r => r.status === 200), 'renovações concorrentes devem funcionar');
const renewed = concurrentRefreshes.map(r => r.headers.getSetCookie().find(c => c.startsWith('refreshToken=')).split(';')[0]);
assert.equal(new Set(renewed).size, 1, 'abas concorrentes devem receber o mesmo refresh token');
await request('/api/auth/refresh', 'POST');
await request('/api/accounts');
await request('/api/auth/forgot-password', 'POST', { email });
const recovery = await messageContaining('Use este token');
const token = recovery.match(/token para redefinir sua senha: (\S+)\. Ele/)?.[1];
assert.ok(token, 'token de recuperação ausente');
const nextPassword = `Test-${randomUUID()}!`;
await request('/api/auth/reset-password', 'POST', { email, token, novaSenha: nextPassword });
await request('/api/accounts', 'GET', undefined, 401); // SecurityStamp revogou o JWT anterior.
jar.clear();
await request('/api/auth/login', 'POST', { email, password: nextPassword });
await request('/api/accounts');
const copiedJwt = jar.get('jwt');
await request('/api/auth/logout', 'POST');
const revoked = await fetch(process.env.TEST_FINANCE_URL ?? 'http://finance-api:8081/api/v1/accounts', {
  headers: { Authorization: `Bearer ${copiedJwt}` },
});
assert.equal(revoked.status, 401, 'JWT copiado deve ser rejeitado após logout no serviço financeiro');
assert.ok(!jar.has('jwt') && !jar.has('refreshToken'), 'logout deve limpar os cookies');
await request('/api/accounts', 'GET', undefined, 401);
console.log('PASS fluxo completo: cadastro, e-mail, login, bancos, transação, renovação, recuperação e saída.');
console.log('PASS sessões: quatro renovações concorrentes e JWT copiado revogado após logout na API financeira.');
console.log(`Conta de teste criada: ${email}`);
