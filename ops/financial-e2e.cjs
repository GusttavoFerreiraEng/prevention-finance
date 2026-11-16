// Integração real: nenhum page.route, mock de API ou alteração de autenticação.
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { chromium } = require('/tmp/ui-review/node_modules/playwright');
const root='/evidence', base=process.env.E2E_BASE_URL||'http://localhost:3000';
assert.equal(new URL(base).hostname,'localhost','Use apenas o frontend descartável localhost');
const stage=process.env.E2E_STAGE||'flows';
const write=(name,data)=>{fs.writeFileSync(root+'/'+name,JSON.stringify(data,null,2)+'\n',{mode:0o600});if(name==='results.json')fs.chmodSync(root+'/'+name,0o644);};
const read=name=>JSON.parse(fs.readFileSync(root+'/'+name,'utf8'));
let state=fs.existsSync(root+'/fixture.json')?read('fixture.json'):null;
const results=fs.existsSync(root+'/results.json')?read('results.json'):[];
const secrets=[];
const contexts={},pages={},meters={};
let browser;
const money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100).replace(/\s/g,' ');
const dateBR=s=>s.split('-').reverse().join('/');
function safe(value){let s=String(value);for(const v of secrets)if(v)s=s.split(v).join('[REDACTED]');return s.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,'[REDACTED]');}
function save(){write('fixture.json',state);write('results.json',results);}
function remember(){if(state)for(const u of Object.values(state.users)){secrets.push(u.password);}}
remember();
async function ready(){for(let n=0;n<150;n++){try{const r=await fetch(base+'/api/health');if(r.status===200)return;}catch{}await new Promise(r=>setTimeout(r,1000));}throw Error('Stack descartável não ficou saudável');}
function mark(who){const t=Date.now(),m=meters[who];if(!m||t-m.start>=61500)meters[who]={start:t,used:1};else m.used++;}
async function pace(who,reserve=20){const m=meters[who];if(m&&m.used+reserve>90&&Date.now()-m.start<61500){console.log('WAIT janela de rate limit real, usuário '+who);await new Promise(r=>setTimeout(r,Math.max(0,61500-(Date.now()-m.start))));meters[who]={start:Date.now(),used:0};}}
async function check(id,title,expected,fn){
  await pace('A');await pace('B');
  const begin=Date.now();
  try{const obtained=await fn();results.push({id,title,status:'PASS',expected,obtained:obtained===undefined?'Conforme esperado':obtained,duration_ms:Date.now()-begin});save();console.log('PASS '+id+' '+title);}
  catch(e){const message=safe(e.message);results.push({id,title,status:'FAIL',expected,obtained:message,duration_ms:Date.now()-begin});save();for(const [who,p]of Object.entries(pages)){try{await p.screenshot({path:root+'/failure-'+id+'-'+who+'.png',fullPage:true});}catch{}}throw Error(id+' '+message);}
}
async function cookie(who){const all=await contexts[who].cookies();for(const c of all)secrets.push(c.value);return all.filter(c=>['jwt','refreshToken'].includes(c.name)).map(c=>c.name+'='+c.value).join('; ');}
async function api(who,path,method='GET',body,key,want=200,direct=false){
  await pace(who,5);mark(who);
  const headers={'Content-Type':'application/json',Origin:base};
  if(direct){const c=(await contexts[who].cookies()).find(c=>c.name==='jwt');assert.ok(c,'Sessão real obrigatória');secrets.push(c.value);headers.Authorization='Bearer '+c.value;}
  else headers.Cookie=await cookie(who);
  if(key)headers['Idempotency-Key']=key;
  const url=(direct?'http://finance-api:8081/api/v1/':base+'/api/finance/')+path;
  const r=await fetch(url,{method,headers,redirect:'manual',...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const raw=await r.text();let data;try{data=JSON.parse(raw)}catch{data={};}
  assert.equal(r.status,want,method+' '+path.split('?')[0]+' status; mensagem: '+(data.error||''));
  return data;
}
function model(who){return state.users[who].model;}
function expectedSummary(who,from=state.from,to=state.to){
  const m=model(who),valid=m.transactions.filter(t=>!t.deleted&&t.occurred_on>=from&&t.occurred_on<=to);
  const income=valid.filter(t=>t.kind==='income').reduce((n,t)=>n+t.amount_cents,0);
  const expense=valid.filter(t=>t.kind==='expense').reduce((n,t)=>n+t.amount_cents,0);
  return {balance_cents:Object.values(m.accounts).filter(a=>!a.archived).reduce((n,a)=>n+a.balance,0),income_cents:income,expense_cents:expense,net_cents:income-expense};
}
async function verify(who){
  const a=await api(who,'accounts?include_archived=true');
  assert.equal(a.accounts.length,Object.keys(model(who).accounts).length,'Quantidade de contas');
  for(const item of a.accounts){const e=model(who).accounts[item.id];assert.ok(e,'Conta estrangeira na listagem');assert.equal(item.balance_cents,e.balance,'Saldo em centavos de '+e.name);assert.equal(item.opening_balance_cents,e.opening);assert.equal(!!item.archived_at,!!e.archived);assert.equal(item.name,e.name);assert.equal(item.type,e.type);}
  const s=await api(who,'dashboard/summary?from='+state.from+'&to='+state.to),exp=expectedSummary(who);
  for(const k of Object.keys(exp))assert.equal(s[k],exp[k],'Resumo '+k);
  assert.equal(s.by_category.reduce((n,c)=>n+c.amount_cents,0),exp.expense_cents,'Distribuição de despesas');
  assert.equal(s.series.reduce((n,c)=>n+c.income_cents,0),exp.income_cents,'Série de receitas');
  assert.equal(s.series.reduce((n,c)=>n+c.expense_cents,0),exp.expense_cents,'Série de despesas');
  return exp;
}
async function settled(page){await page.waitForFunction(()=>{const b=document.querySelector('.refresh-button');return b&&!b.disabled;},{},{timeout:20000});}
async function nav(who,label){const p=pages[who],target=p.getByRole('button',{name:label,exact:true});if(!(await target.isVisible()))await p.getByRole('button',{name:'Abrir menu',exact:true}).click();await target.click();await settled(p);}
async function mutation(who,method,path,button,want=201){
  await pace(who);const p=pages[who];
  const [r]=await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/finance/'+path&&r.request().method()===method),button.click()]);
  const data=await r.json();assert.equal(r.status(),want,method+' '+path+'; '+(data.error||''));
  const record={data,body:r.request().postDataJSON(),key:r.request().headers()['idempotency-key']};
  await settled(p);
  return record;
}
async function login(who,stored=false){
  const u=state.users[who];
  const ctx=await browser.newContext({viewport:{width:1366,height:768},locale:'pt-BR',reducedMotion:'reduce',...(stored?{storageState:root+'/session-'+who+'.json'}:{})});
  contexts[who]=ctx;const p=pages[who]=await ctx.newPage();
  p.on('response',r=>{const path=new URL(r.url()).pathname;if(path.startsWith('/api/finance/')||path==='/api/auth/profile')mark(who);});
  p.on('pageerror',e=>{state.jsErrors.push(safe(e.message));});
  await p.goto(base+(stored?'/dashboard':'/'),{waitUntil:'networkidle'});
  if(!stored){await p.getByLabel('E-mail',{exact:true}).fill(u.email);await p.getByLabel('Senha',{exact:true}).fill(u.password);await p.getByRole('button',{name:'Acessar painel',exact:true}).click();await p.waitForURL('**/dashboard');}
  await settled(p);
  const r=await fetch(base+'/api/auth/profile',{headers:{Cookie:await cookie(who)}});
  assert.equal(r.status,200,'Perfil da sessão real');const profile=await r.json();u.id=String(profile.id);
}
async function account(who,name,opening,type='checking'){
  await nav(who,'Minhas contas');const p=pages[who],f=p.locator('#secao-contas form');
  await f.getByLabel('Nome da conta',{exact:true}).fill(name);await f.getByRole('combobox',{name:'Tipo da conta',exact:true}).selectOption(type);await f.getByLabel('Saldo inicial em R$',{exact:true}).fill((opening/100).toFixed(2).replace('.',','));
  const r=await mutation(who,'POST','accounts',f.getByRole('button',{name:'Criar conta',exact:true}));
  model(who).accounts[r.data.id]={name,type,opening,balance:opening,archived:false};return r.data.id;
}
async function category(who,name,kind='expense'){
  await nav(who,'Categorias');const f=pages[who].locator('#secao-categorias form');
  await f.getByLabel('Nome da categoria',{exact:true}).fill(name);await f.getByRole('combobox',{name:'Tipo',exact:true}).selectOption(kind);
  const r=await mutation(who,'POST','categories',f.getByRole('button',{name:'Criar categoria',exact:true}));
  model(who).categories[r.data.id]={name,kind,archived:false};return r.data.id;
}
function applyTransaction(who,t,old){
  const m=model(who);if(old&&!old.deleted)m.accounts[old.account_id].balance-=old.kind==='income'?old.amount_cents:-old.amount_cents;
  const next={...old,...t,deleted:false};
  m.accounts[next.account_id].balance+=next.kind==='income'?next.amount_cents:-next.amount_cents;
  if(old)Object.assign(old,next);else m.transactions.push(next);return next;
}
async function transaction(who,{account:aid,category:cat,amount,kind,description,date},editing){
  const p=pages[who];
  if(editing){await nav(who,'Transações');const f=p.locator('#secao-historico form');await f.getByRole('button',{name:'Limpar',exact:true}).click();await settled(p);const row=p.locator('#secao-historico .movement-row').filter({has:p.getByText(editing.description,{exact:true})});await row.getByRole('button',{name:'Editar lançamento',exact:true}).click();}
  else{await p.getByRole('button',{name:'Novo lançamento',exact:true}).click();}
  const f=p.locator('#secao-lancamento form');
  if(aid!==undefined)await f.getByRole('combobox',{name:'Conta',exact:true}).selectOption(aid);
  const desiredKind=kind===undefined?(editing?undefined:'expense'):kind;
  if(desiredKind!==undefined&&await f.getByRole('combobox',{name:'Tipo',exact:true}).inputValue()!==desiredKind)await f.getByRole('combobox',{name:'Tipo',exact:true}).selectOption(desiredKind);
  if(cat!==undefined)await f.getByRole('combobox',{name:'Categoria',exact:true}).selectOption(cat||'');
  if(amount!==undefined)await f.getByLabel('Valor em R$',{exact:true}).fill((amount/100).toFixed(2).replace('.',','));
  if(description!==undefined)await f.getByLabel('Descrição',{exact:true}).fill(description);
  if(date!==undefined)await f.getByRole('textbox',{name:'Data',exact:true}).fill(dateBR(date));
  const r=await mutation(who,editing?'PATCH':'POST','transactions'+(editing?'/'+editing.id:''),f.getByRole('button',{name:editing?'Salvar alterações':'Salvar lançamento',exact:true}),editing?200:201);
  const record=applyTransaction(who,{...r.body,id:editing?editing.id:r.data.id},editing);return {...r,record};
}
async function filter(who,opts={}){
  await nav(who,'Transações');const p=pages[who],f=p.locator('#secao-historico form');
  const fields={kind:'Tipo',account:'Conta',category:'Categoria',sort:'Ordenação',size:'Itens por página'};
  for(const k of Object.keys(fields))if(opts[k]!==undefined)await f.getByRole('combobox',{name:fields[k],exact:true}).selectOption(String(opts[k]));
  if(opts.search!==undefined)await f.getByRole('textbox',{name:'Pesquisar',exact:true}).fill(opts.search);
  const [r]=await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/finance/transactions'&&r.request().method()==='GET'),f.getByRole('button',{name:'Filtrar',exact:true}).click()]);
  assert.equal(r.status(),200);const data=await r.json();await settled(p);
  const descriptions=await p.locator('#secao-historico .movement-copy > strong').allTextContents();assert.deepEqual(descriptions,data.transactions.map(t=>t.description||'Transferência'));
  return data;
}
async function clearFilters(who){const p=pages[who];await nav(who,'Transações');await p.locator('#secao-historico form').getByRole('button',{name:'Limpar',exact:true}).click();await settled(p);}
async function period(who,from,to){
  const p=pages[who];await p.getByRole('button',{name:'Escolher período',exact:true}).click();
  await p.getByRole('textbox',{name:'De',exact:true}).fill(dateBR(from));await p.getByRole('textbox',{name:'Até',exact:true}).fill(dateBR(to));
  await p.getByRole('button',{name:'Aplicar período',exact:true}).click();await settled(p);
}
async function archiveCategory(who,id){
  await nav(who,'Categorias');const p=pages[who],name=model(who).categories[id].name;
  await p.getByRole('button',{name:'Arquivar categoria '+name,exact:true}).click();
  await mutation(who,'DELETE','categories/'+id,p.getByRole('dialog').getByRole('button',{name:'Arquivar categoria',exact:true}),200);
  model(who).categories[id].archived=true;
}
async function archiveAccount(who,id){
  await nav(who,'Minhas contas');const p=pages[who],a=model(who).accounts[id];
  await p.locator('.account-detail').filter({has:p.getByRole('heading',{name:a.name,exact:true})}).getByRole('button',{name:'Arquivar conta',exact:true}).click();
  await mutation(who,'PATCH','accounts/'+id+'/archive',p.getByRole('dialog').getByRole('button',{name:'Arquivar conta',exact:true}),200);
  a.archived=true;
}
async function deleteTx(who,t){
  await clearFilters(who);const p=pages[who];
  await p.locator('#secao-historico .movement-row').filter({has:p.getByText(t.description,{exact:true})}).getByRole('button',{name:'Excluir lançamento',exact:true}).click();
  await mutation(who,'DELETE','transactions/'+t.id,p.getByRole('dialog').getByRole('button',{name:'Excluir lançamento',exact:true}),200);
  model(who).accounts[t.account_id].balance-=t.kind==='income'?t.amount_cents:-t.amount_cents;t.deleted=true;
}
async function uiSummary(who){
  await nav(who,'Visão geral');const p=pages[who];await p.getByRole('button',{name:'Atualizar dados',exact:true}).click();await settled(p);
  const values=await p.locator('#secao-visao-geral .summary-value .sr-only').allTextContents();
  assert.deepEqual(values.map(s=>s.replace(/\s/g,' ')),Object.values(expectedSummary(who)).map(money));return expectedSummary(who);
}
async function authenticateFixture(){
  const confirmations=read('confirmations.json');assert.equal(confirmations.length,2);
  for(const u of Object.values(state.users)){const entry=confirmations.find(x=>x.email===u.email);assert.ok(entry&&entry.code,'Código de fixture ausente');secrets.push(entry.code);const r=await fetch(base+'/api/auth/confirm-email',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({email:u.email,code:entry.code})});assert.equal(r.status,200,'Confirmação real');}
  await login('A');await login('B');
}
async function archivedEditing(){
  await check('F35','Editar histórico com todas as contas arquivadas','Zero contas ativas; lançamento histórico continua editável sem novo vínculo',async()=>{
    for(const id of Object.keys(model('B').accounts))if(!model('B').accounts[id].archived)await archiveAccount('B',id);
    assert.equal(Object.values(model('B').accounts).filter(a=>!a.archived).length,0);
    await clearFilters('B');const p=pages.B,t=state.bExpense;
    await p.locator('#secao-historico .movement-row').filter({has:p.getByText(t.description,{exact:true})}).getByRole('button',{name:'Editar lançamento',exact:true}).click();
    const f=p.locator('#secao-lancamento form'),button=f.getByRole('button',{name:'Salvar alterações',exact:true});
    assert.equal(await button.isEnabled(),true,'Salvar edição histórica não deve exigir uma conta ativa');
    await f.getByLabel('Descrição',{exact:true}).fill('QA B Histórico revisado');await p.screenshot({path:root+'/historico-arquivado-editavel.png',fullPage:true});const r=await mutation('B','PATCH','transactions/'+t.id,button,200);applyTransaction('B',{...r.body,id:t.id},t);return verify('B');
  });
}
async function flows(){
  await authenticateFixture();
  const A=model('A'),B=model('B'),day=n=>state.from.slice(0,8)+String(n).padStart(2,'0');
  await check('F01','Duas sessões reais e estado financeiro inicial','Usuários distintos; zero contas e saldos',async()=>{assert.notEqual(state.users.A.id,state.users.B.id);await verify('A');await verify('B');return {users:2,balance_A:0,balance_B:0};});
  await check('F02','Criar contas e saldos iniciais pela interface','A: 100000 + 20000 + 0; B: 50000 + 10000 centavos',async()=>{state.a1=await account('A','QA A Corrente',100000);state.a2=await account('A','QA A Reserva',20000,'savings');state.a3=await account('A','QA A Dinheiro',0,'cash');state.b1=await account('B','QA B Privada',50000);state.b2=await account('B','QA B Reserva',10000,'savings');return {A:await verify('A'),B:await verify('B')};});
  await check('F03','Editar nome e tipo de conta','Saldo inicial e saldo atual preservados',async()=>{await nav('A','Minhas contas');const p=pages.A;await p.locator('.account-detail').filter({hasText:'QA A Corrente'}).getByRole('button',{name:'Editar conta',exact:true}).click();const f=p.locator('#secao-contas form');await f.getByLabel('Nome da conta',{exact:true}).fill('QA A Principal');await f.getByRole('combobox',{name:'Tipo da conta',exact:true}).selectOption('other');await mutation('A','PATCH','accounts/'+state.a1,f.getByRole('button',{name:'Salvar conta',exact:true}),200);Object.assign(A.accounts[state.a1],{name:'QA A Principal',type:'other'});return verify('A');});
  await check('F04','Categorias padrão e personalizadas pela interface','Padrões sem duplicar; categorias de receita/despesa e proprietários distintos',async()=>{const first=await api('A','categories'),again=await api('A','categories');assert.equal(first.categories.length,7);assert.deepEqual(first.categories,again.categories);state.cIncome=await category('A','QA Honorários','income');state.cExpense=await category('A','QA Mercado');state.cOther=await category('A','QA Lazer');state.cB=await category('B','QA B Privada');return {defaults:7,custom_A:3,custom_B:1};});
  await check('F05','Editar categoria','Nome atualizado, tipo e vínculos preservados',async()=>{await nav('A','Categorias');const p=pages.A;await p.getByRole('button',{name:'Editar categoria QA Mercado',exact:true}).click();const f=p.locator('#secao-categorias form');await f.getByLabel('Nome da categoria',{exact:true}).fill('QA Compras');await mutation('A','PATCH','categories/'+state.cExpense,f.getByRole('button',{name:'Salvar categoria',exact:true}),200);A.categories[state.cExpense].name='QA Compras';const data=await api('A','categories');assert.equal(data.categories.find(c=>c.id===state.cExpense).name,'QA Compras');});
  await check('F06','Criar receita pela interface','250000 centavos adicionados à conta A Principal',async()=>{state.income=(await transaction('A',{account:state.a1,category:state.cIncome,amount:250000,kind:'income',description:'QA Recebimento',date:day(5)})).record;return verify('A');});
  await check('F07','Criar despesa com centavos pela interface','12345 centavos subtraídos sem arredondamento indevido',async()=>{state.editable=(await transaction('A',{account:state.a1,category:state.cExpense,amount:12345,description:'QA Mercado inicial',date:day(6)})).record;return verify('A');});
  await check('F08','Editar valor e descrição','Despesa substituída por 15001 centavos; sem novo lançamento',async()=>{await transaction('A',{amount:15001,description:'QA Mercado editado'},state.editable);return verify('A');});
  await check('F09','Editar conta, categoria e data de lançamento','Origem devolve o valor; destino recebe a despesa; data civil dia 07',async()=>{await transaction('A',{account:state.a2,category:state.cOther,date:day(7)},state.editable);return verify('A');});
  await check('F10','Trocar tipo de lançamento','Despesa passa a receita e depois volta; totais recalculados',async()=>{await transaction('A',{kind:'income',category:state.cIncome},state.editable);await verify('A');await transaction('A',{kind:'expense',category:state.cOther},state.editable);return verify('A');});
  await check('F11','Exclusão lógica pela interface e repetição pela API','Saldo recomposto uma única vez; registro deixa o histórico',async()=>{await deleteTx('A',state.editable);await api('A','transactions/'+state.editable.id,'DELETE',undefined,undefined,200);const h=await api('A','transactions?from='+state.from+'&to='+state.to);assert.ok(!h.transactions.some(t=>t.id===state.editable.id));return verify('A');});
  await check('F12','Despesas independentes dos dois usuários','A e B mantêm seus próprios saldos e categorias',async()=>{state.expenseCapture=await transaction('A',{account:state.a1,category:state.cExpense,amount:20000,description:'QA Despesa mantida',date:day(8)});state.bExpense=(await transaction('B',{account:state.b1,category:state.cB,amount:1111,description:'QA B Despesa privada',date:day(8)})).record;return {A:await verify('A'),B:await verify('B')};});
  await check('F13','Transferência pela interface','50000 centavos entre contas próprias; total/receitas/despesas invariáveis',async()=>{await nav('A','Transferências');const f=pages.A.locator('#secao-transferencias form');await f.getByRole('combobox',{name:'Conta de origem',exact:true}).selectOption(state.a1);await f.getByRole('combobox',{name:'Conta de destino',exact:true}).selectOption(state.a2);await f.getByLabel('Valor a transferir em R$',{exact:true}).fill('500,00');await f.getByRole('textbox',{name:'Data da transferência',exact:true}).fill(dateBR(day(9)));await f.getByLabel('Descrição (opcional)',{exact:true}).fill('QA Reserva');state.transferCapture=await mutation('A','POST','transfers',f.getByRole('button',{name:'Transferir',exact:true}));const t={...state.transferCapture.body,id:state.transferCapture.data.id};A.transfers.push(t);A.accounts[t.source_account_id].balance-=t.amount_cents;A.accounts[t.destination_account_id].balance+=t.amount_cents;return verify('A');});
  await check('F14','Transferência sem saldo pela interface','409 com feedback; nenhuma retirada/adicional parcial',async()=>{const p=pages.A,f=p.locator('#secao-transferencias form');await f.getByRole('combobox',{name:'Conta de origem',exact:true}).selectOption(state.a2);await f.getByRole('combobox',{name:'Conta de destino',exact:true}).selectOption(state.a1);await f.getByLabel('Valor a transferir em R$',{exact:true}).fill('9000,00');await mutation('A','POST','transfers',f.getByRole('button',{name:'Transferir',exact:true}),409);await p.getByRole('alert').filter({hasText:'Saldo insuficiente'}).waitFor();await p.screenshot({path:root+'/transferencia-recusada.png',fullPage:true});return verify('A');});
  await check('F15','Idempotência de lançamento e transferência no BFF','Repetições sequenciais/concorrentes retornam o mesmo ID; payload diferente retorna 409',async()=>{for(const [path,capture]of[['transactions',state.expenseCapture],['transfers',state.transferCapture]]){assert.ok(capture.key,'Chave de idempotência ausente no formulário');for(let n=0;n<2;n++){const r=await api('A',path,'POST',capture.body,capture.key,201);assert.equal(r.id,capture.data.id);}const replies=await Promise.all(Array.from({length:3},()=>api('A',path,'POST',capture.body,capture.key,201)));assert.ok(replies.every(r=>r.id===capture.data.id));await api('A',path,'POST',{...capture.body,amount_cents:capture.body.amount_cents+1},capture.key,409);}return verify('A');});
  await check('F16','Isolamento da chave de idempotência por usuário','B pode usar a mesma chave de A em uma operação própria sem compartilhar registros',async()=>{const body={account_id:state.b1,category_id:state.cB,kind:'expense',amount_cents:1,description:'QA B chave independente',occurred_on:day(10)};const r=await api('B','transactions','POST',body,state.expenseCapture.key,201);applyTransaction('B',{...body,id:r.id});assert.notEqual(r.id,state.expenseCapture.data.id);return verify('B');});
  await check('F17','Lançamento fora do período corrente','Saldo disponível inclui todas as datas; indicadores mensais não incluem o mês anterior',async()=>{state.outside=(await transaction('A',{account:state.a1,category:state.cIncome,amount:777,kind:'income',description:'QA Fora do período',date:state.previousFrom.slice(0,8)+'05'})).record;return verify('A');});
  await check('F18','Filtro de período e indicadores pela interface','Período anterior mostra receita de 777 centavos sem alterar saldo disponível',async()=>{await period('A',state.previousFrom,state.previousTo);await nav('A','Visão geral');const p=pages.A;const values=await p.locator('#secao-visao-geral .summary-value .sr-only').allTextContents();const e=expectedSummary('A',state.previousFrom,state.previousTo);assert.deepEqual(values.map(s=>s.replace(/\s/g,' ')),Object.values(e).map(money));await period('A',state.from,state.to);return uiSummary('A');});
  await check('F19','Filtros combinados de histórico','Tipo/conta/categoria/pesquisa retornam somente a despesa mantida',async()=>{const h=await filter('A',{kind:'expense',account:state.a1,category:state.cExpense,search:'mantida',sort:'asc'});assert.equal(h.total,1);assert.equal(h.transactions[0].id,state.expenseCapture.data.id);return {total:h.total};});
  await check('F20','Filtro de transferência por conta de destino','Transferência encontrada pela conta recebedora; despesa não é misturada',async()=>{const h=await filter('A',{kind:'transfer',account:state.a2,category:'',search:''});assert.equal(h.total,1);assert.equal(h.transactions[0].id,state.transferCapture.data.id);await clearFilters('A');return {total:h.total};});
  await check('F21','Busca sem resultados','Estado vazio real e sem erros',async()=>{const h=await filter('A',{search:'inexistente-e2e'});assert.equal(h.total,0);await pages.A.getByRole('heading',{name:'Nenhuma movimentação encontrada.',exact:true}).waitFor();await clearFilters('A');});
  await check('F22','Arquivar categoria com histórico','Não aparece nas novas escolhas; referências e despesas anteriores são preservadas',async()=>{await archiveCategory('A',state.cExpense);await verify('A');await pages.A.getByRole('button',{name:'Novo lançamento',exact:true}).click();assert.equal(await pages.A.locator('#secao-lancamento').getByRole('combobox',{name:'Categoria',exact:true}).locator('option[value="'+state.cExpense+'"]').count(),0);});
  await check('F23','Editar lançamento mantendo categoria arquivada','Edição de descrição permitida sem trocar a categoria histórica',async()=>{await transaction('A',{description:'QA Despesa mantida revisada'},state.expenseCapture.record);return verify('A');});
  await check('F24','Arquivar conta com histórico','Saldo sai do disponível, mas receitas e histórico anteriores permanecem',async()=>{state.archivedTx=(await transaction('A',{account:state.a3,category:state.cIncome,amount:5000,kind:'income',description:'QA Conta arquivada',date:day(10)})).record;await archiveAccount('A',state.a3);return verify('A');});
  await check('F25','Editar lançamento mantendo conta arquivada','Descrição editável sem transferir o lançamento para outra conta',async()=>{await transaction('A',{description:'QA Conta arquivada revisada',kind:'income'},state.archivedTx);return verify('A');});
  await check('F26','Excluir lançamento de conta arquivada','Exclusão lógica e recálculo sem alterar o total das contas ativas',async()=>{await deleteTx('A',state.archivedTx);return verify('A');});
  await check('F27','Proibir novos movimentos em recursos arquivados','Novas operações e troca para referência arquivada recusadas sem reservar chave',async()=>{
    const body={account_id:state.a3,category_id:null,kind:'expense',amount_cents:100,description:'QA inválida',occurred_on:day(10)};
    await api('A','transactions','POST',body,'archived-account-test',404);
    await api('A','transactions','POST',{...body,account_id:state.a1,category_id:state.cExpense},'archived-category-test',404);
    await api('A','transfers','POST',{...state.transferCapture.body,destination_account_id:state.a3},'archived-transfer-test',404);
    await api('A','transactions/'+state.expenseCapture.record.id,'PATCH',{account_id:state.a3},undefined,404);
    const probe={...body,account_id:state.a1,category_id:state.cOther,description:'QA Prova de atribuição arquivada'},created=await api('A','transactions','POST',probe,'retained-assignment-probe',201);
    const record=applyTransaction('A',{...probe,id:created.id});
    await api('A','transactions/'+created.id,'PATCH',{category_id:state.cExpense},undefined,404);
    await api('A','transactions/'+created.id,'DELETE',undefined,undefined,200);A.accounts[state.a1].balance+=record.amount_cents;record.deleted=true;
    return verify('A');
  });
  await check('F28','Paginação e ordenação pela interface','Duas páginas sem repetição/omissão; ordenação crescente e decrescente',async()=>{for(let i=1;i<=12;i++){const body={account_id:state.a1,category_id:null,kind:'income',amount_cents:1,description:'QA Parcela '+String(i).padStart(2,'0'),occurred_on:day(12+i%3)};const r=await api('A','transactions','POST',body,'pagination-'+i,201);applyTransaction('A',{...body,id:r.id});}await clearFilters('A');const first=await filter('A',{sort:'asc',size:10});assert.equal(first.transactions.length,10);assert.equal(first.total,15);const p=pages.A;const [response]=await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/finance/transactions'&&new URL(r.url()).searchParams.get('page')==='2'),p.getByRole('button',{name:'Próxima',exact:true}).click()]);const second=await response.json();await settled(p);assert.equal(second.transactions.length,5);const union=first.transactions.concat(second.transactions);assert.equal(new Set(union.map(t=>t.id)).size,15);assert.ok(union.every((t,i)=>i===0||union[i-1].occurred_on<=t.occurred_on));const desc=await filter('A',{sort:'desc',size:100});assert.equal(desc.total,15);assert.ok(desc.transactions.every((t,i,a)=>i===0||a[i-1].occurred_on>=t.occurred_on));await clearFilters('A');return {first:10,second:5,total:15};});
  await check('F28b','Transferências concorrentes com chaves distintas','Uma transferência aprovada e outra recusada por saldo; nenhuma retirada parcial',async()=>{
    const body={source_account_id:state.a1,destination_account_id:state.a2,amount_cents:250000,description:'QA Concorrência de saldo',occurred_on:day(15)},auth=await cookie('A');
    const replies=await Promise.all(['concurrent-budget-a','concurrent-budget-b'].map(async key=>{mark('A');const r=await fetch(base+'/api/finance/transfers',{method:'POST',headers:{Cookie:auth,Origin:base,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};}));
    assert.deepEqual(replies.map(r=>r.status).sort(),[201,409]);const approved=replies.find(r=>r.status===201);A.transfers.push({...body,id:approved.data.id});A.accounts[state.a1].balance-=body.amount_cents;A.accounts[state.a2].balance+=body.amount_cents;return verify('A');
  });
  await check('F29','Autorização cruzada no BFF e diretamente na API Go','IDs de A recusados para B com 404; saldos dos dois usuários inalterados',async()=>{
    const tx=state.expenseCapture.record,body={account_id:state.a1,category_id:null,kind:'expense',amount_cents:100,description:'QA tentativa cruzada',occurred_on:day(10)};
    const probes=[['PATCH','accounts/'+state.a1,{name:'Invadida'}],['PATCH','accounts/'+state.a1+'/archive',{}],['PATCH','categories/'+state.cOther,{name:'Invadida'}],['DELETE','categories/'+state.cOther],['PATCH','transactions/'+tx.id,{amount_cents:1}],['DELETE','transactions/'+tx.id],['POST','transactions',body],['POST','transactions',{...body,account_id:state.b1,category_id:state.cOther}],['PATCH','transactions/'+state.bExpense.id,{account_id:state.a1}],['PATCH','transactions/'+state.bExpense.id,{category_id:state.cOther}],['POST','transfers',{...state.transferCapture.body,source_account_id:state.b1,destination_account_id:state.a2}],['POST','transfers',{...state.transferCapture.body,destination_account_id:state.b1}]];
    for(const direct of [false,true])for(let i=0;i<probes.length;i++){const [method,path,payload]=probes[i];await api('B',path,method,payload,'foreign-'+direct+'-'+i,404,direct);}
    for(const direct of [false,true]){const h=await api('B','transactions?account_id='+state.a1,'GET',undefined,undefined,200,direct);assert.equal(h.total,0);const cats=await api('B','categories','GET',undefined,undefined,200,direct);assert.ok(!cats.categories.some(c=>Object.hasOwn(A.categories,c.id)));}
    return {denied:24,A:await verify('A'),B:await verify('B')};
  });
  await check('F30','BFF sem sessão e origem cruzada','Leitura anônima retorna 401; escrita cross-site retorna 403',async()=>{assert.equal((await fetch(base+'/api/finance/accounts')).status,401);const r=await fetch(base+'/api/finance/accounts',{method:'POST',headers:{Cookie:await cookie('B'),'Content-Type':'application/json',Origin:'https://other.example.test'},body:JSON.stringify({name:'QA proibida',type:'cash',opening_balance_cents:0})});assert.equal(r.status,403);return {anonymous:401,cross_origin:403};});
  await check('F31','Validações financeiras e chave obrigatória','Sem chave: 400; valor negativo: 422; sem modificação parcial',async()=>{const body={...state.expenseCapture.body,category_id:state.cOther};await api('A','transactions','POST',body,undefined,400);await api('A','transactions','POST',{...body,amount_cents:-1},'invalid-amount-key',422);await api('A','transfers','POST',{...state.transferCapture.body,destination_account_id:state.a1},'same-account-key',422);return verify('A');});
  await check('F32','Dashboard real, análises e isolamento visual','Valores do modelo exibidos completos; nenhum dado A na interface B',async()=>{const a=await uiSummary('A'),b=await uiSummary('B');await nav('B','Transações');assert.ok(!(await pages.B.locator('#secao-historico').innerText()).includes('QA Despesa mantida'));await pages.A.screenshot({path:root+'/dashboard-A.png',fullPage:true});await nav('A','Análises');await pages.A.getByRole('heading',{name:'Distribuição das despesas',exact:true}).waitFor();await pages.A.screenshot({path:root+'/analises-A.png',fullPage:true});return {A:a,B:b};});
  await check('F33','Logout, rejeição da sessão antiga e novo login','Dados persistidos e cookie antigo recusado pelo BFF/Go',async()=>{
    for(const who of ['A','B']){const oldCookie=await cookie(who),oldJwt=(await contexts[who].cookies()).find(c=>c.name==='jwt').value,p=pages[who];await p.getByRole('button',{name:'Menu da sua conta',exact:true}).click();await p.getByRole('button',{name:'Sair',exact:true}).last().click();await p.waitForURL(base+'/');assert.equal((await fetch(base+'/api/finance/accounts',{headers:{Cookie:oldCookie}})).status,401);assert.equal((await fetch('http://finance-api:8081/api/v1/accounts',{headers:{Authorization:'Bearer '+oldJwt}})).status,401);await contexts[who].close();await login(who);await verify(who);await contexts[who].storageState({path:root+'/session-'+who+'.json'});fs.chmodSync(root+'/session-'+who+'.json',0o600);}
    return {users:2,revoked_sessions:2};
  });
  await check('F34','Interface financeira móvel com dados reais','Indicadores e histórico alcançáveis, sem overflow horizontal',async()=>{const p=pages.A;await p.setViewportSize({width:390,height:844});await nav('A','Visão geral');await settled(p);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await p.screenshot({path:root+'/dashboard-mobile-A.png',fullPage:true});await p.setViewportSize({width:1366,height:768});assert.deepEqual(state.jsErrors,[]);});
  await archivedEditing();
}
async function ledger(suffix){
  const db=read('ledger-'+suffix+'.json'),users=read('users-'+suffix+'.json'),uids=new Set(users.map(u=>String(u.id)));
  await check(suffix==='before'?'D01':'D02','Conciliação independente dos dois bancos ('+suffix+')','Sem órfãos; exclusão lógica e saldos iguais ao modelo',async()=>{
    assert.equal(users.length,2);assert.ok(users.every(u=>u.confirmed===1));
    for(const a of db.accounts){assert.ok(uids.has(a.user_id),'Proprietário financeiro sem usuário');let n=Number(a.opening_balance_cents);for(const t of db.transactions.filter(t=>t.account_id===a.id&&!t.deleted_at))n+=t.kind==='income'?Number(t.amount_cents):-Number(t.amount_cents);for(const t of db.transfers){if(t.source_account_id===a.id)n-=Number(t.amount_cents);if(t.destination_account_id===a.id)n+=Number(t.amount_cents);}assert.equal(Number(a.balance_cents),n,'View de saldo contra razão independente');const who=Object.keys(state.users).find(w=>state.users[w].id===a.user_id);assert.equal(n,model(who).accounts[a.id].balance,'Razão contra modelo dos cenários');}
    for(const c of db.categories){assert.ok(uids.has(c.user_id));const who=Object.keys(state.users).find(w=>state.users[w].id===c.user_id),e=model(who).categories[c.id];if(e){assert.equal(c.name,e.name);assert.equal(c.kind,e.kind);assert.equal(!!c.archived_at,!!e.archived);}}
    assert.equal(db.categories.filter(c=>c.seed_key).length,14,'Padrões duplicados ou ausentes');
    assert.equal(db.transactions.length,Object.values(state.users).reduce((n,u)=>n+u.model.transactions.length,0),'Lançamento duplicado ou perdido');
    for(const t of db.transactions){assert.ok(uids.has(t.user_id));assert.ok(db.accounts.some(a=>a.id===t.account_id&&a.user_id===t.user_id));if(t.category_id)assert.ok(db.categories.some(c=>c.id===t.category_id&&c.user_id===t.user_id&&c.kind===t.kind));const who=Object.keys(state.users).find(w=>state.users[w].id===t.user_id),e=model(who).transactions.find(x=>x.id===t.id);assert.ok(e);for(const key of ['account_id','category_id','kind','amount_cents','description','occurred_on'])assert.equal(t[key],e[key],'Campo persistido '+key);assert.equal(!!t.deleted_at,!!e.deleted);}
    for(const t of db.transfers){assert.ok(db.accounts.some(a=>a.id===t.source_account_id&&a.user_id===t.user_id));assert.ok(db.accounts.some(a=>a.id===t.destination_account_id&&a.user_id===t.user_id));const who=Object.keys(state.users).find(w=>state.users[w].id===t.user_id),e=model(who).transfers.find(x=>x.id===t.id);assert.ok(e);for(const key of ['source_account_id','destination_account_id','amount_cents','description','occurred_on'])assert.equal(t[key],e[key],'Transferência persistida '+key);}
    assert.ok(db.transactions.some(t=>t.id===state.editable.id&&t.deleted_at),'Exclusão deve preservar linha');
    assert.ok(db.transactions.some(t=>t.id===state.archivedTx.id&&t.deleted_at));
    assert.ok(db.accounts.some(a=>a.id===state.a3&&a.archived_at));
    assert.ok(db.request_keys.every(k=>k.response!==null),'Chave reservada sem operação concluída');
    assert.ok(!db.request_keys.some(k=>/^(foreign-|archived-|invalid-|same-account)/.test(k.key)),'Falha não pode reservar chave');
    assert.equal(db.transfers.length,Object.values(state.users).reduce((n,u)=>n+u.model.transfers.length,0),'Transferência duplicada');
    if(suffix==='after')assert.deepEqual(db,read('ledger-before.json'),'Razão alterado pela reinicialização');
    return {users:users.length,accounts:db.accounts.length,transactions:db.transactions.length,soft_deleted:db.transactions.filter(t=>t.deleted_at).length,transfers:db.transfers.length,keys:db.request_keys.length,orphan_owners:0};
  });
}
(async()=>{
  if(stage==='provision'){
    await ready();const now=new Date(),y=now.getUTCFullYear(),m=now.getUTCMonth(),iso=d=>d.toISOString().slice(0,10);
    state={run:crypto.randomUUID(),from:iso(new Date(Date.UTC(y,m,1))),to:iso(new Date(Date.UTC(y,m+1,0))),previousFrom:iso(new Date(Date.UTC(y,m-1,1))),previousTo:iso(new Date(Date.UTC(y,m,0))),users:{},jsErrors:[]};
    for(const who of ['A','B']){const u={email:'finance-e2e-'+who.toLowerCase()+'-'+crypto.randomBytes(8).toString('hex')+'@example.test',password:crypto.randomBytes(24).toString('base64url')+'aA1!',model:{accounts:{},categories:{},transactions:[],transfers:[]}};state.users[who]=u;secrets.push(u.password);const r=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({email:u.email,password:u.password})});assert.equal(r.status,200,'Cadastro descartável real');}
    save();console.log('PASS provisionamento de dois usuários descartáveis via BFF/Auth API');return;
  }
  if(stage==='ledger'||stage==='ledger-after'){await ledger(stage==='ledger'?'before':'after');return;}
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  if(stage==='flows')await flows();
  else if(stage==='archived-only'){
    await authenticateFixture();state.b1=await account('B','QA B Arquivada',50000);
    state.bExpense=(await transaction('B',{account:state.b1,category:null,amount:100,description:'QA B Histórico',date:state.from.slice(0,8)+'05'})).record;
    await archivedEditing();
  }
  else if(stage==='persistence'){
    await login('A',true);await login('B',true);
    await check('P01','Persistência após reiniciar Next, Go, C#, MySQL e PostgreSQL','Sessões emitidas anteriormente e todos os dados financeiros preservados',async()=>{const A=await verify('A'),B=await verify('B');await uiSummary('A');await uiSummary('B');await pages.A.screenshot({path:root+'/apos-reinicio-A.png',fullPage:true});assert.deepEqual(state.jsErrors,[]);return {A,B,valid_sessions:2};});
  }else throw Error('Etapa não permitida');
  save();
})().catch(e=>{console.error('FAIL '+safe(e.message));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();});

