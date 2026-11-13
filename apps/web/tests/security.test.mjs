import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const original = Object.fromEntries(['PUBLIC_BASE_URL','BFF_PROXY_KEY','TRUST_PROXY_HEADERS'].map(key => [key,process.env[key]]));
afterEach(() => { for(const [key,value] of Object.entries(original)) { if(value===undefined) delete process.env[key]; else process.env[key]=value; } });
async function sourceModule(file) {
  const source=(await readFile(new URL(file,import.meta.url),'utf8')).replace(/import\s+['"]server-only['"];?/g,'');
  const { outputText }=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { unsafeOrigin }=await sourceModule('../src/lib/request-security.ts');
const { authHeaders }=await sourceModule('../src/lib/auth-headers.ts');
const request=(headers,method='POST')=>({method,headers:new Headers(headers)});

test('produção rejeita origem, esquema e metadados cross-site falsificados',()=>{
  process.env.PUBLIC_BASE_URL='https://finance.example.test';
  assert.equal(unsafeOrigin(request({origin:'https://attacker.test',host:'finance.example.test','x-forwarded-host':'attacker.test'})),true);
  assert.equal(unsafeOrigin(request({origin:'http://finance.example.test'})),true);
  assert.equal(unsafeOrigin(request({origin:'https://finance.example.test','sec-fetch-site':'cross-site'})),true);
  assert.equal(unsafeOrigin(request({origin:'https://finance.example.test'})),false);
});
test('callback OAuth GET e clientes sem Origin continuam suportados',()=>{
  assert.equal(unsafeOrigin(request({origin:'https://accounts.google.com'},'GET')),false);
  assert.equal(unsafeOrigin(request({})),false);
});
test('IP informado pelo visitante só é repassado quando o proxy confiável está configurado',()=>{
  process.env.BFF_PROXY_KEY='test-internal-key';
  delete process.env.TRUST_PROXY_HEADERS;
  const incoming=request({'x-forwarded-for':'198.51.100.9','x-prevention-proxy-key':'forged'});
  assert.equal(authHeaders(incoming).has('X-Prevention-Proxy-Key'),false);
  process.env.TRUST_PROXY_HEADERS='true';
  const trusted=authHeaders(incoming);
  assert.equal(trusted.get('X-Prevention-Proxy-Key'),'test-internal-key');
  assert.equal(trusted.get('X-Prevention-Client-IP'),'198.51.100.9');
  assert.equal(authHeaders(request({'x-forwarded-for':'invalid'})).has('X-Prevention-Client-IP'),false);
});
