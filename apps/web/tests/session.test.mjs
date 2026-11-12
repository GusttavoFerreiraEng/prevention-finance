import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const originalFetch = globalThis.fetch;
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
beforeEach(() => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: undefined }));
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
  else delete globalThis.navigator;
});
async function client() {
  const source = await readFile(new URL('../src/lib/api.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText + `\n// ${Math.random()}`).toString('base64')}`);
}

test('requisições paralelas renovam a sessão uma única vez e repetem os dados', async () => {
  const { apiFetch } = await client();
  let refreshed = false, refreshes = 0;
  globalThis.fetch = async (path) => {
    if (path === '/api/auth/refresh') {
      refreshes++;
      await new Promise(resolve => setTimeout(resolve, 20));
      refreshed = true;
      return new Response('{}');
    }
    return new Response('{}', { status: refreshed ? 200 : 401 });
  };
  const responses = await Promise.all([apiFetch('/api/accounts'), apiFetch('/api/transactions')]);
  assert.equal(refreshes, 1);
  assert.deepEqual(responses.map(r => r.status), [200, 200]);
});

test('sessão revogada exige novo login, sem ciclo de tentativas', async () => {
  const { apiFetch, SessionExpiredError } = await client();
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('', { status: 401 }); };
  await assert.rejects(apiFetch('/api/accounts'), SessionExpiredError);
  assert.equal(calls, 2);
});

test('falha de infraestrutura não tenta renovar nem repete uma gravação', async () => {
  const { apiFetch } = await client();
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('', { status: 503 }); };
  const response = await apiFetch('/api/accounts', { method: 'POST', body: '{}' });
  assert.equal(response.status, 503);
  assert.equal(calls, 1);
});

test('indisponibilidade ao renovar não é tratada como sessão revogada', async () => {
  const { apiFetch, SessionExpiredError } = await client();
  globalThis.fetch = async path => new Response('', { status: path === '/api/auth/refresh' ? 503 : 401 });
  await assert.rejects(apiFetch('/api/accounts'), error => !(error instanceof SessionExpiredError));
});

test('erros de validação são apresentados sem expor HTML de infraestrutura', async () => {
  const { responseMessage } = await client();
  assert.equal(await responseMessage(Response.json({ errors: { Email: ['E-mail inválido.'] } }), 'Falha'), 'E-mail inválido.');
  assert.equal(await responseMessage(new Response('<html>bad gateway</html>'), 'Tente novamente'), 'Tente novamente');
});

test('duas abas compartilham o bloqueio de renovação e reutilizam os cookies atualizados', async () => {
  let queue = Promise.resolve(), refreshes = 0, refreshed = false;
  const names = [];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: {
    request(name, callback) {
      names.push(name);
      const next = queue.then(callback);
      queue = next.catch(() => {});
      return next;
    },
  } } });
  globalThis.fetch = async path => {
    if (path === '/api/auth/refresh') {
      refreshes++;
      await new Promise(resolve => setTimeout(resolve, 20));
      refreshed = true;
      return new Response('{}');
    }
    return new Response('{}', { status: refreshed ? 200 : 401 });
  };
  // Cada import mantém seu próprio estado, como duas abas do navegador.
  const a = await client(), b = await client();
  const responses = await Promise.all([a.apiFetch('/api/accounts'), b.apiFetch('/api/transactions')]);
  assert.equal(refreshes, 1);
  assert.deepEqual(responses.map(r => r.status), [200, 200]);
  assert.deepEqual(names, ['prevention-finance-session', 'prevention-finance-session']);
});

test('Web Locks preserva a sessão se a consulta de validação estiver indisponível', async () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request: (_, fn) => fn() } } });
  const { apiFetch, SessionExpiredError } = await client();
  let refreshes = 0;
  globalThis.fetch = async path => {
    if (path === '/api/auth/refresh') refreshes++;
    return new Response('', { status: path === '/api/auth/profile' ? 503 : 401 });
  };
  await assert.rejects(apiFetch('/api/accounts'), error => !(error instanceof SessionExpiredError));
  assert.equal(refreshes, 0);
});
