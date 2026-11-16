// Ataques de baixo impacto somente no projeto descartável do runner financeiro.
// Sem mocks de HTTP financeiro, HAR/traces, credenciais reais ou destinos externos.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('/tmp/ui-review/node_modules/playwright');
const root = '/evidence', base = process.env.E2E_BASE_URL;
assert.equal(base, 'http://localhost:3000', 'Origem de teste local obrigatória');
const fixture = JSON.parse(fs.readFileSync(root + '/fixture.json', 'utf8'));
const confirmations = JSON.parse(fs.readFileSync(root + '/confirmations.json', 'utf8'));
const results = [], users = {}, meters = {}, secrets = [];
let browser;
const key = () => 'security-' + crypto.randomUUID();
const day = fixture.from.slice(0, 8) + '10';
const clean = s => {
  for (const value of secrets) if (value) s = String(s).split(value).join('[REDACTED]');
  return String(s).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[REDACTED]');
};
async function check(id, title, fn) {
  try { const evidence = await fn(); results.push({ id, title, status:'PASS', evidence: evidence || 'Conforme esperado' }); console.log('PASS ' + id + ' ' + title); }
  catch (e) {
    results.push({ id, title, status:'FAIL', evidence: clean(e.message) });
    if(browser){let index=0;for(const context of browser.contexts())for(const page of context.pages()){
      try{await page.screenshot({path:root+'/security-failure-'+id+'-'+(index++)+'.png',fullPage:true});}catch{}
    }}
    throw Error(id + ': ' + clean(e.message));
  }
  finally {
    fs.writeFileSync(root + '/security-results.json', JSON.stringify(results, null, 2), { mode:0o600 });
    // Only sanitized outcomes; parent evidence directory remains private (0700).
    fs.chmodSync(root + '/security-results.json', 0o644);
  }
}
async function pace(who) {
  const now = Date.now(); let m = meters[who];
  if (!m || now - m.start > 62000) m = meters[who] = { start:now, used:0 };
  if (m.used >= 65) { console.log('WAIT limite real de requisições (' + who + ')'); await new Promise(r => setTimeout(r, Math.max(0, 62000 - (now - m.start)))); m = meters[who] = { start:Date.now(), used:0 }; }
  m.used++;
}
async function request(who, path, options={}) {
  const {method='GET', body, direct=false, service='finance', origin=base, headers:extra={}} = options;
  if (who) await pace(who);
  const headers = { 'Content-Type':'application/json', ...(origin === null ? {} : {Origin:origin}), ...extra };
  if (who) {
    if (direct) headers.Authorization = 'Bearer ' + users[who].jwt;
    else headers.Cookie = users[who].cookie;
  }
  const url = direct ? (service==='auth' ? 'http://auth-api:5000' : 'http://finance-api:8081/api/v1') + path : base + path;
  const response = await fetch(url, {method, headers, redirect:'manual', signal:AbortSignal.timeout(15000), ...(body === undefined ? {} : {body:JSON.stringify(body)})});
  const text = await response.text(); let data; try { data = JSON.parse(text); } catch { data = null; }
  return {status:response.status, data, text, headers:response.headers};
}
function status(r, expected) { assert.equal(r.status, expected, 'Status HTTP esperado ' + expected); return r.data; }
async function fin(who, path, options={}) { return request(who, options.direct ? '/' + path : '/api/finance/' + path, options); }
async function create(who, path, body, idem=key()) { return status(await fin(who,path,{method:'POST',body,headers:{'Idempotency-Key':idem}}),201); }
async function balances(who) { return status(await fin(who,'accounts?include_archived=true'),200).accounts; }
async function setup() {
  browser = await chromium.launch({headless:true,args:['--no-sandbox']});
  for (const who of ['A','B']) {
    const u = fixture.users[who]; secrets.push(u.password);
    const code = confirmations.find(c=>c.email===u.email)?.code; assert.ok(code, 'Código somente do banco descartável'); secrets.push(code);
    status(await request(null,'/api/auth/confirm-email',{method:'POST',body:{email:u.email,code}}),200);
    const context = await browser.newContext({locale:'pt-BR',viewport:{width:1366,height:768}});
    const login = await context.request.post(base+'/api/auth/login',{data:{email:u.email,password:u.password},headers:{Origin:base}});
    assert.equal(login.status(),200,'Login real pelo BFF');
    const cookies = await context.cookies(); for (const c of cookies) secrets.push(c.value);
    const jwt = cookies.find(c=>c.name==='jwt')?.value; assert.ok(jwt,'Cookie real');
    const cookieFlags=login.headersArray().filter(h=>h.name.toLowerCase()==='set-cookie')
      .map(h=>h.value.split(';').slice(1).map(flag=>flag.trim().toLowerCase()));
    users[who] = {context,jwt,cookieFlags,cookie:cookies.map(c=>c.name+'='+c.value).join('; ')};
    users[who].id = String(status(await request(who,'/api/auth/profile'),200).id);
    users[who].account = (await create(who,'accounts',{name:'Audit '+who,type:'checking',opening_balance_cents:100000})).id;
    users[who].reserve = (await create(who,'accounts',{name:'Reserva '+who,type:'savings',opening_balance_cents:0})).id;
    users[who].category = (await create(who,'categories',{name:'Audit '+who,kind:'expense'})).id;
    users[who].tx = (await create(who,'transactions',{account_id:users[who].account,category_id:users[who].category,kind:'expense',amount_cents:100,description:'Privado '+who,occurred_on:day})).id;
  }
}
const txbody = (who, extra={}) => ({account_id:users[who].account,category_id:users[who].category,kind:'expense',amount_cents:10,description:'Audit literal',occurred_on:day,...extra});
(async()=>{
  await setup();
  await check('S01','Sessões, perfil e cookies reais',async()=>{
    assert.notEqual(users.A.id, users.B.id);
    for(const who of ['A','B']){
      const cs=(await users[who].context.cookies()).filter(c=>['jwt','refreshToken'].includes(c.name)); assert.equal(cs.length,2);
      for(const c of cs){assert.ok(c.httpOnly);assert.equal(c.sameSite,'Strict');assert.equal(c.domain,'localhost');assert.equal(c.path,'/');assert.ok(c.secure,'BFF de produção usa Secure');}
      assert.equal(users[who].cookieFlags.length,2);
      for(const flags of users[who].cookieFlags){assert.ok(flags.includes('httponly'));assert.ok(flags.includes('secure'));assert.ok(flags.includes('samesite=strict'));assert.ok(!flags.some(f=>f.startsWith('domain=')),'Set-Cookie não deve definir Domain');}
      const profile = status(await request(who,'/api/auth/profile?user_id='+users[who==='A'?'B':'A'].id),200); assert.equal(String(profile.id),users[who].id);
    } return {users:2,HttpOnly:true,SameSite:'Strict',Secure:true,hostOnly:true,domain_attribute_absent:true};
  });
  await check('S02','BOLA de escrita via BFF e Go direto',async()=>{
    const beforeA=await balances('A'),beforeB=await balances('B'); let denied=0;
    for(const direct of [false,true]){
      const a=users.A,b=users.B;
      const probes=[['accounts/'+a.account,'PATCH',{name:'intruso'}],['accounts/'+a.account+'/archive','PATCH',{}],['categories/'+a.category,'PATCH',{name:'intruso'}],['categories/'+a.category,'DELETE'],['transactions/'+a.tx,'PATCH',{amount_cents:1}],['transactions/'+a.tx,'DELETE'],['transactions','POST',txbody('B',{account_id:a.account})],['transactions','POST',txbody('B',{category_id:a.category})],['transfers','POST',{source_account_id:a.account,destination_account_id:b.reserve,amount_cents:1,occurred_on:day}],['transfers','POST',{source_account_id:b.account,destination_account_id:a.reserve,amount_cents:1,occurred_on:day}]];
      for(const [path,method,body] of probes){const r=await fin('B',path,{direct,method,body,headers:{'Idempotency-Key':key()}});assert.ok([404,422].includes(r.status),'ID estrangeiro deve ser recusado');denied++;}
    }
    assert.deepEqual(await balances('A'),beforeA);assert.deepEqual(await balances('B'),beforeB);return {denied,changed_balances:0};
  });
  await check('S03','BOLA de leitura, histórico, resumo e parâmetros de identidade',async()=>{
    for(const direct of [false,true]){
      const a=status(await fin('B','accounts?user_id='+users.A.id,{direct}),200).accounts; assert.ok(!a.some(x=>x.id===users.A.account));
      const c=status(await fin('B','categories?user_id='+users.A.id,{direct}),200).categories; assert.ok(!c.some(x=>x.id===users.A.category));
      const h=status(await fin('B','transactions?account_id='+users.A.account+'&category_id='+users.A.category,{direct}),200); assert.equal(h.total,0);
      const s=status(await fin('B','dashboard/summary?from='+fixture.from+'&to='+fixture.to+'&user_id='+users.A.id,{direct}),200);assert.equal(s.balance_cents,99900);assert.equal(s.expense_cents,100);
    } return {foreign_rows:0,summary_bound_to_session:true};
  });
  await check('S04','SQLi em filtros, ordenação, datas e IDs',async()=>{
    const payloads=["' OR '1'='1", "'; SELECT 1; --", "%' UNION SELECT NULL --"];
    for(const text of payloads){const h=status(await fin('A','transactions?search='+encodeURIComponent(text)),200);assert.equal(h.total,0);}
    for(const q of ['sort='+encodeURIComponent('desc; SELECT 1'),'account_id='+encodeURIComponent("' OR 1=1 --"),'page=1%20OR%201=1','page_size=1000000','from=2026-01-01%27','to=1900-00-01']){
      const r=await fin('A','transactions?'+q);assert.ok([400,422].includes(r.status),'Filtro inválido deve ter 4xx');
    } return {literal_searches:3,invalid_filters:6,no_sql_errors:true};
  });
  await check('S05','SQLi persistida é texto literal sem mudança de esquema',async()=>{
    const name="Audit '); SELECT 1; --";
    const a=await create('A','accounts',{name,type:'cash',opening_balance_cents:0});
    assert.equal((await balances('A')).find(x=>x.id===a.id).name,name);return {stored_literal:true,accounts_query_still_200:true};
  });
  await check('S06','Mass assignment de proprietário, saldo e campos internos',async()=>{
    for(const extra of [{user_id:users.B.id},{balance_cents:999999},{id:users.B.account},{archived_at:'2026-01-01'}]) status(await fin('A','accounts',{method:'POST',body:{name:'Audit inválido',type:'cash',opening_balance_cents:0,...extra}}),400);
    for(const extra of [{user_id:users.B.id},{deleted_at:day},{balance_cents:9999}]) status(await fin('A','transactions',{method:'POST',body:txbody('A',extra),headers:{'Idempotency-Key':key()}}),400);
    status(await fin('A','accounts/'+users.A.account,{method:'PATCH',body:{opening_balance_cents:999999}}),400);
    return {protected_payloads_rejected:8};
  });
  await check('S07','Tipos monetários, limites, negativos e corpo extra',async()=>{
    for(const amount of [-1,0,10000000001,1.5,'100',null]){const r=await fin('A','transactions',{method:'POST',body:txbody('A',{amount_cents:amount}),headers:{'Idempotency-Key':key()}});assert.ok([400,422].includes(r.status));}
    for(const name of ['', 'x'.repeat(101)])status(await fin('A','accounts',{method:'POST',body:{name,type:'cash',opening_balance_cents:0}}),422);
    const r=await fetch(base+'/api/finance/accounts',{method:'POST',headers:{Origin:base,Cookie:users.A.cookie,'Content-Type':'application/json'},body:'{} {}'});assert.equal(r.status,400);
    return {invalid_inputs_rejected:9};
  });
  await check('S08','CSRF em mutações, aliases, autenticação e vínculo',async()=>{
    const probes=[['/api/finance/accounts','POST',{name:'CSRF',type:'cash',opening_balance_cents:0}],['/api/accounts','POST',{}],['/api/transactions','POST',{}],['/api/auth/logout','POST',{}],['/api/auth/change-password','POST',{}],['/api/auth/login','POST',{}],['/api/v1/auth/google/link','POST',{}]];
    for(const [path,method,body]of probes)status(await request('A',path,{method,body,origin:'https://attacker.invalid'}),403);
    status(await request('A','/api/finance/accounts',{method:'POST',body:{},origin:'null'}),403);
    status(await request('A','/api/finance/accounts',{method:'POST',body:{},headers:{'Sec-Fetch-Site':'cross-site'}}),403);
    status(await request('A','/api/auth/profile'),200);return {cross_origin_denied:9,session_unchanged:true};
  });
  await check('S09','CORS não concede leitura com credenciais a origem externa',async()=>{
    for(const service of ['finance','auth']){
      const path=service==='auth'?'/api/v1/auth/perfil':'/accounts';
      const r=await request('A',path,{direct:true,service,method:'OPTIONS',origin:'https://attacker.invalid',headers:{'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'}});
      assert.notEqual(r.headers.get('access-control-allow-origin'),'https://attacker.invalid');assert.notEqual(r.headers.get('access-control-allow-origin'),'*');
    }return {allow_external_origin:false};
  });
  await check('S10','BFLA Admin, interno e SSRF por caminho do BFF',async()=>{
    status(await request('A','/api/v1/auth/promover/email',{direct:true,service:'auth',method:'POST',body:{email:fixture.users.B.email}}),403);
    for(const path of ['/internal/auth/validate','/api/finance/internal/auth/validate','/api/auth/delete-account','/api/auth/promover']){const r=await request('A',path);assert.ok([404,405].includes(r.status));}
    status(await request(null,'/internal/auth/validate',{direct:true,service:'auth'}),401);
    status(await request(null,'/api/finance/accounts',{headers:{'X-User-Id':users.A.id}}),401);
    return {admin_denied:true,internal_not_published:true,client_identity_ignored:true};
  });
  await check('S11','JWT adulterado é recusado pelo Auth e Go',async()=>{
    const pieces=users.A.jwt.split('.'); const changed=pieces[0]+'.'+pieces[1]+'.'+(pieces[2][0]==='a'?'b':'a')+pieces[2].slice(1);
    for(const [service,path]of [['auth','/internal/auth/validate'],['finance','/accounts']]) status(await request(null,path,{direct:true,service,headers:{Authorization:'Bearer '+changed}}),401);
    return {forged_tokens_denied:2};
  });
  await check('S12','Idempotência concorrente de lançamento e conteúdo diferente',async()=>{
    const k=key(),body=txbody('A',{amount_cents:7});
    const replies=await Promise.all(Array.from({length:3},()=>fin('A','transactions',{method:'POST',body,headers:{'Idempotency-Key':k}})));
    const ids=replies.map(r=>status(r,201).id);assert.equal(new Set(ids).size,1);
    status(await fin('A','transactions',{method:'POST',body:{...body,amount_cents:8},headers:{'Idempotency-Key':k}}),409);
    return {parallel_requests:3,created_rows:1,payload_conflict:409};
  });
  await check('S13','Transferências concorrentes com saldo insuficiente',async()=>{
    const before=(await balances('A')).find(a=>a.id===users.A.account).balance_cents;
    const body={source_account_id:users.A.account,destination_account_id:users.A.reserve,amount_cents:60000,occurred_on:day};
    const out=await Promise.all(Array.from({length:2},()=>fin('A','transfers',{method:'POST',body,headers:{'Idempotency-Key':key()}})));
    assert.deepEqual(out.map(x=>x.status).sort(),[201,409]);
    const all=await balances('A');assert.equal(all.find(a=>a.id===users.A.account).balance_cents,before-60000);assert.equal(all.find(a=>a.id===users.A.reserve).balance_cents,60000);
    return {requests:2,committed:1,refused:1,no_partial_operation:true};
  });
  await check('S14','XSS persistido, DOM e CSP na aplicação de produção',async()=>{
    const payload='<img src=x onerror="globalThis.__pfAuditXss=1">';
    const a=await create('A','accounts',{name:payload,type:'cash',opening_balance_cents:0});
    const c=await create('A','categories',{name:payload,kind:'expense'});
    await create('A','transactions',txbody('A',{account_id:a.id,category_id:c.id,description:payload}));
    await pace('A');const page=await users.A.context.newPage();
    const response=await page.goto(base+'/dashboard',{waitUntil:'networkidle'});const policy=response.headers()['content-security-policy'];
    assert.ok(policy.includes("'nonce-"));assert.ok(policy.includes("'strict-dynamic'"));assert.ok(!policy.includes("'unsafe-eval'"));assert.ok(policy.includes("frame-ancestors 'none'"));
    await page.waitForFunction(()=>{const refresh=document.querySelector('.refresh-button');return refresh&&!refresh.disabled;},{},{timeout:20000});
    await page.getByText(payload,{exact:true}).first().waitFor({state:'visible',timeout:15000});
    assert.equal(await page.locator('img[onerror*="__pfAuditXss"]').count(),0,'O payload persistido não deve criar HTML ativo');
    assert.equal(await page.evaluate(()=>globalThis.__pfAuditXss),undefined,'O payload persistido não deve executar');
    // strict-dynamic deliberately trusts scripts created by trusted scripts.
    // Exercise untrusted HTML attributes, not a script inserted by DevTools.
    const probe=await page.evaluate(async()=>{
      globalThis.__pfCspProbe=0;const violations=[];
      const listener=e=>violations.push(e.effectiveDirective);
      document.addEventListener('securitypolicyviolation',listener);
      const holder=document.createElement('div');
      holder.innerHTML='<img src="data:image/png;base64,AA==" onerror="globalThis.__pfCspProbe=1">';
      const image=holder.firstChild;
      const errored=new Promise(resolve=>image.addEventListener('error',resolve,{once:true}));
      document.body.append(holder);await errored;await new Promise(r=>setTimeout(r,100));
      holder.remove();document.removeEventListener('securitypolicyviolation',listener);
      return {marker:globalThis.__pfCspProbe,violations};
    });
    assert.equal(probe.marker,0,'CSP deve bloquear handler inline não confiável');
    assert.ok(probe.violations.some(d=>d==='script-src-attr'||d==='script-src'),'A tentativa deve produzir violação CSP');
    await page.screenshot({path:root+'/security-xss-literal.png',fullPage:true});
    const second=await page.reload({waitUntil:'networkidle'});assert.notEqual(second.headers()['content-security-policy'],policy,'Nonce muda a cada resposta');
    return {stored_payload_escaped:true,untrusted_inline_handler_blocked:true,csp_violation_observed:true,per_response_nonce:true};
  });
  await check('S15','XSS refletido em URL e saída de erro',async()=>{
    const context=await browser.newContext({locale:'pt-BR'}),page=await context.newPage();
    await page.goto(base+'/?auth_error='+encodeURIComponent('<svg onload="globalThis.__pfAuditXss=1">'),{waitUntil:'networkidle'});
    await page.getByRole('alert').filter({hasText:'Não foi possível concluir o acesso Google. Tente novamente.'}).waitFor();
    assert.equal(await page.locator('svg[onload]').count(),0);assert.equal(await page.evaluate(()=>globalThis.__pfAuditXss),undefined);
    const r=await fin('B','transactions?sort='+encodeURIComponent('<script>alert(1)</script>'));assert.ok([400,422].includes(r.status));assert.ok(!r.text.includes('<script>'));
    await page.goto(base+'/confirmar-email',{waitUntil:'networkidle'});
    await page.getByText('Se houver confirmação pendente, use o código do e-mail. Já tem conta? Volte para entrar.',{exact:true}).waitFor();
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('textbox',{name:'E-mail',exact:true}).fill(fixture.users.A.email);
    const [resend]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/auth/resend-confirmation'),page.getByRole('button',{name:'Reenviar código',exact:true}).click()]);
    assert.equal(resend.status(),200);
    await page.getByRole('status').filter({hasText:'Se houver confirmação pendente, enviaremos um código para esse e-mail.'}).waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mensagem genérica não deve causar overflow mobile');
    await page.screenshot({path:root+'/security-generic-confirmation-mobile.png',fullPage:true});
    await context.close();return {url_payload_not_executed:true,real_auth_error_toast:true,errors_generic:true,generic_confirmation_mobile:true,resend_status:200};
  });
  await check('S16','Texto incompatível com PostgreSQL tem erro de validação',async()=>{
    const before=await balances('A');
    status(await fin('A','accounts',{method:'POST',body:{name:'Audit\u0000inválido',type:'cash',opening_balance_cents:0}}),422);
    status(await fin('A','transactions',{method:'POST',body:txbody('A',{description:'Audit\u0000inválido'}),headers:{'Idempotency-Key':key()}}),422);
    status(await fin('A','transactions?search=Audit%00inv%C3%A1lido'),400);
    status(await fin('A','transactions?search=%FF',{direct:true}),400);
    // Next.js normalizes malformed UTF-8 in the query to valid U+FFFD before
    // forwarding. Check that behavior explicitly rather than accepting any 2xx.
    const throughBff=status(await fin('A','transactions?search=%FF'),200);
    const normalized=status(await fin('A','transactions?search=%EF%BF%BD'),200);
    assert.deepEqual(throughBff,normalized,'BFF deve tratar a consulta como Unicode normalizado, sem ignorar o filtro');
    assert.equal(throughBff.total,0);
    assert.deepEqual(await balances('A'),before,'Entradas inválidas não devem alterar saldos');
    return {invalid_text_4xx:4,bff_utf8_normalized:true,bff_matches_valid_unicode_query:true,server_errors:0,unchanged_balances:true};
  });
  await check('S17','Logout revoga token copiado também na API financeira',async()=>{
    status(await request('B','/api/auth/logout',{method:'POST',body:{}}),200);
    status(await request('B','/api/auth/profile'),401);
    status(await fin('B','accounts',{direct:true}),401);
    status(await request('B','/internal/auth/validate',{direct:true,service:'auth'}),401);
    return {old_cookie:401,old_bearer_finance:401,old_bearer_auth:401};
  });
  console.log('PASS SECURITY ' + results.length + '/' + results.length);
})().catch(e=>{console.error('FAIL ' + clean(e.message));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();});
