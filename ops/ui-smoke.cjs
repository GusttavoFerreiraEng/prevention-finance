const { chromium } = require('/tmp/ui-review/node_modules/playwright');
const assert = require('node:assert/strict');
const AxeBuilder = require('/tmp/ui-review/node_modules/@axe-core/playwright').default;
const base = process.env.E2E_BASE_URL || 'http://localhost:3000';
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const context=await browser.newContext({viewport:{width:1366,height:1000},reducedMotion:'reduce'});
    const page=await context.newPage();const errors=[];
    async function accessibility(label) {
      const report=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
      if(report.violations.length) console.log(JSON.stringify(report.violations.map(({id,impact,nodes})=>({id,impact,targets:nodes.map(node=>node.target)}))));
      assert.equal(report.violations.length,0,'Acessibilidade: '+label);
      console.log('PASS axe '+label);
    }
    page.on('pageerror',error=>errors.push(error.message));
    const initial=await page.goto(base+'/');
    if(process.env.E2E_PRODUCTION==='1') {
      const policy=initial.headers()['content-security-policy']||'';
      assert.match(policy,/script-src[^;]+nonce-/);
      assert.ok(!policy.includes("'unsafe-eval'"));
      assert.equal(await page.locator('script[src]').evaluateAll(scripts=>scripts.every(script=>!!script.nonce)),true);
      console.log('PASS CSP de produção, scripts com nonce e sem unsafe-eval');
    }
    await page.getByRole('button',{name:'Acessar painel',exact:true}).waitFor();
    await accessibility('login');
    await page.getByRole('button',{name:'Acessar painel',exact:true}).click();
    await page.locator('input[type=email][aria-invalid=true]').waitFor();
    assert.equal(await page.locator('input[type=email]').evaluate(element=>element===document.activeElement),true);
    await page.getByLabel('E-mail',{exact:true}).fill(process.env.E2E_EMAIL);
    await page.getByLabel('Senha',{exact:true}).fill(process.env.E2E_PASSWORD);
    await page.getByRole('button',{name:'Mostrar senha',exact:true}).click();
    assert.equal(await page.getByLabel('Senha',{exact:true}).getAttribute('type'),'text');
    await page.getByRole('button',{name:'Ocultar senha',exact:true}).click();
    await page.screenshot({path:'/evidence/login-desktop.png',fullPage:true});
    await page.getByRole('button',{name:'Acessar painel',exact:true}).click();
    await page.waitForURL('**/dashboard');
    await page.getByRole('heading',{name:'Bem-vindo de volta.',exact:true}).waitFor();
    console.log('PASS login, validação própria, foco e mostrar/ocultar senha');
    for(const width of [1440,1024,768,390,360,320]) {
      await page.setViewportSize({width,height:900});
      try {
        await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,null,{timeout:1500});
      } catch {
        console.log(JSON.stringify(await page.evaluate(()=>Array.from(document.querySelectorAll('body *')).filter(element=>element.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(element=>({tag:element.tagName,class:element.className,right:element.getBoundingClientRect().right})))));
        await page.screenshot({path:'/evidence/overflow.png',fullPage:true});
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow em '+width);
    }
    await page.setViewportSize({width:1366,height:1000});
    await page.getByRole('button',{name:'Minhas contas',exact:true}).click();
    await page.getByRole('button',{name:'Criar conta',exact:true}).click();
    const nameField=page.getByRole('textbox',{name:'Nome da conta',exact:true});
    await page.getByRole('alert').filter({hasText:'Preencha este campo.'}).waitFor();
    assert.equal(await nameField.getAttribute('aria-invalid'),'true');
    assert.equal(await nameField.evaluate(element=>element===document.activeElement),true);
    const accountName='UI sprint '+Date.now();
    await nameField.fill(accountName);
    await page.getByRole('textbox',{name:'Saldo inicial em R$',exact:true}).fill('500,00');
    await page.getByRole('button',{name:'Criar conta',exact:true}).click();
    const account=page.locator('.account-detail').filter({hasText:accountName});
    await account.waitFor();
    assert.ok((await account.innerText()).includes('500,00'));
    await account.getByRole('button',{name:/Arquivar/}).click();
    const dialog=page.getByRole('dialog',{name:`Arquivar ${accountName}?`,exact:true});
    await dialog.waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Cancelar',exact:true}).evaluate(element=>element===document.activeElement),true);
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await account.waitFor();
    console.log('PASS conta real criada e confirmação acessível cancelada sem arquivar');
    await page.getByRole('button',{name:'Novo lançamento',exact:true}).click();
    await page.locator('#secao-lancamento').getByRole('combobox',{name:'Conta',exact:true}).selectOption({label:accountName});
    await page.getByRole('textbox',{name:'Valor em R$',exact:true}).fill('12,34');
    const description='UI despesa '+Date.now();
    await page.getByRole('textbox',{name:'Descrição',exact:true}).fill(description);
    await page.getByRole('button',{name:'Salvar lançamento',exact:true}).click();
    await page.getByRole('status').filter({hasText:'Operação concluída.'}).waitFor();
    await page.getByRole('button',{name:'Transações',exact:true}).click();
    await page.locator('#secao-historico').getByText(description,{exact:true}).waitFor();
    console.log('PASS criação de transação e histórico com dados reais');
    await page.getByRole('button',{name:'Minhas contas',exact:true}).click();
    await account.getByRole('button',{name:/Arquivar/}).click();
    await Promise.all([page.waitForResponse(response=>response.url().endsWith('/archive')&&response.status()===200),page.getByRole('dialog').getByRole('button',{name:'Arquivar conta',exact:true}).click()]);
    await page.getByRole('status').filter({hasText:'Operação concluída.'}).waitFor();
    const stored=await page.evaluate(async()=>{
      const response=await fetch('/api/finance/accounts?include_archived=true');
      if(!response.ok)throw new Error('Não foi possível conferir o arquivamento');
      return response.json();
    });
    assert.ok(stored.accounts.find(item=>item.name===accountName)?.archived_at,'arquivamento deve ser persistido');
    await page.getByRole('button',{name:'Transações',exact:true}).click();
    await page.locator('#secao-historico').getByText(description,{exact:true}).waitFor();
    console.log('PASS confirmação e arquivamento real preservam o histórico');
    await page.getByRole('button',{name:'Visão geral',exact:true}).click();
    await accessibility('dashboard desktop');
    await page.screenshot({path:'/evidence/dashboard-desktop.png',fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
    await page.locator('.mobile-drawer[open]').waitFor();await page.keyboard.press('Escape');
    await page.locator('.mobile-drawer[open]').waitFor({state:'hidden'});
    await page.screenshot({path:'/evidence/dashboard-mobile.png',fullPage:true});
    await accessibility('dashboard móvel');
    console.log('PASS menu móvel, Escape e seis larguras sem overflow');
    const cookie=(await context.cookies()).filter(cookie=>cookie.name==='jwt').map(cookie=>cookie.name+'='+cookie.value).join('; ');
    const { runSmoke }=await import('/review/smoke-load.mjs');
    await runSmoke({url:base+'/api/finance/accounts',cookie,requests:30,concurrency:3});
    console.log('PASS leitura financeira autenticada sob concorrência local');
    await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
    await page.locator('.mobile-drawer').getByRole('button',{name:'Sair',exact:true}).click();
    await page.waitForURL(base+'/');
    assert.deepEqual(errors,[]);
    console.log('PASS logout e ausência de erros JavaScript');
    // Cenários visuais isolados: respostas controladas só no navegador de teste.
    await page.route('**/api/auth/providers',route=>route.fulfill({json:{local:false,google:true}}));
    await page.goto(base+'/');
    await page.getByRole('link',{name:'Entrar com Google',exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Acessar painel',exact:true}).count(),0);
    await page.route('**/api/v1/auth/google/pending',route=>route.fulfill({json:{email:'link-ui@example.test'}}));
    await page.route('**/api/v1/auth/google/link',route=>route.fulfill({status:503,json:{error:'Serviço temporariamente indisponível.'}}));
    await page.goto(base+'/vincular-google');
    await page.getByRole('button',{name:'Conectar ao Google',exact:true}).click();
    await page.locator('input[aria-invalid=true]').waitFor();
    await page.getByLabel('Senha da conta existente',{exact:true}).fill('test-password');
    await page.getByRole('button',{name:'Conectar ao Google',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Serviço temporariamente indisponível.'}).waitFor();
    assert.equal(await page.getByLabel('Senha da conta existente',{exact:true}).inputValue(),'test-password');
    await page.screenshot({path:'/evidence/google-link-mobile.png',fullPage:true});
    console.log('PASS estados GoogleOnly e falha recuperável na vinculação (respostas controladas)');
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
