// Respostas controladas ficam exclusivamente no navegador de teste; nenhuma série é gravada.
const { chromium } = require('/tmp/ui-review/node_modules/playwright');
const AxeBuilder = require('/tmp/ui-review/node_modules/@axe-core/playwright').default;
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const base = process.env.E2E_BASE_URL || 'http://localhost:3000';
const stage = process.env.E2E_STAGE || 'auth';
const sizes = [[1920,1080],[1536,864],[1440,900],[1366,768],[1280,720],[390,844],[375,812],[360,800],[320,568]];
const pages = ['', 'cadastro', 'recuperar-senha', 'redefinir-senha', 'confirmar-email', 'vincular-google'];
const evidence = '/evidence/after';
(async () => {
  const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({locale:'pt-BR',reducedMotion:'reduce',viewport:{width:1366,height:768}});
    const page = await context.newPage(), errors=[];
    fs.mkdirSync(evidence,{recursive:true});
    page.on('pageerror', e=>errors.push(e.name));
    async function fits(label) {
      await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1,null,{timeout:4000});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,label);
    }
    async function axe(label) {
      const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
      if(result.violations.length)console.log(JSON.stringify({label,violations:result.violations.map(x=>({id:x.id,targets:x.nodes.map(n=>n.target)}))}));
      assert.equal(result.violations.length,0,label);
    }
    async function navigate(route) {
      await page.goto(base+'/'+route,{waitUntil:'domcontentloaded',timeout:60000});
      try {await page.locator(route ? '.auth-card h1' : '.login-form-side h2').waitFor();}
      catch(error) {
        console.log(JSON.stringify({route:route||'login',viewport:page.viewportSize(),headings:await page.locator('h1').allTextContents(),pageErrors:errors}));
        await page.screenshot({path:evidence+'/navigation-failure.png',fullPage:true});
        throw error;
      }
      if(!route) await page.getByRole('link',{name:'Entrar com Google',exact:true}).waitFor();
      await page.waitForLoadState('networkidle', {timeout:20000});
      await page.evaluate(()=>document.fonts.ready);
    }
    if(stage==='auth') {
      await page.route('**/api/v1/auth/google/pending',r=>r.fulfill({json:{email:'qa-layout@example.test'}}));
      await page.route('**/api/v1/auth/google/link',r=>r.fulfill({status:503,json:{error:'Indisponível'}}));
      const layout=[];
      for(const [width,height] of sizes) {
        await page.setViewportSize({width,height});
        for(const route of pages) {
          await navigate(route);await fits(route+' '+width);
          if(route==='vincular-google')await page.getByLabel('Senha da conta existente',{exact:true}).waitFor();
          if(!route) {
            const gap=await page.locator('.login-form').evaluate(form=>form.querySelector('button[type="submit"]').getBoundingClientRect().top-form.querySelector('a').getBoundingClientRect().bottom);
            assert.ok(gap>=8&&gap<=24,'botão próximo dos campos no celular e notebook');
          }
          if(route==='recuperar-senha') {
            const links=await page.locator('.auth-links').evaluate(nav=>{
              const box=nav.getBoundingClientRect(),first=nav.firstElementChild.getBoundingClientRect(),last=nav.lastElementChild.getBoundingClientRect();
              return {left:first.left-box.left,right:box.right-last.right};
            });
            assert.ok(Math.abs(links.left)<=1&&Math.abs(links.right)<=1,'Voltar à esquerda e token à direita');
          }
          if(!route && width<=760) {
            const top=await page.locator('.login-story').evaluate(story=>{
              const box=story.getBoundingClientRect();
              const content=[story.querySelector('.brand'),...story.querySelectorAll('h1 span')].map(e=>e.getBoundingClientRect());
              return {visible:box.top>=12&&content.every(r=>r.left>=box.left&&r.right<=box.right+1&&r.top>=box.top&&r.bottom<=box.bottom),fieldFont:parseFloat(getComputedStyle(document.querySelector('#login-email')).fontSize)};
            });
            assert.equal(top.visible,true,'marca e título completos e com margem no topo do celular');
            assert.ok(top.fieldFont>=16,'campo legível sem solicitar zoom de foco no iPhone');
          }
          const result=await page.evaluate(()=>({height:innerHeight,scroll:document.documentElement.scrollHeight,innerScrollers:[...document.querySelectorAll('main,section,form')].filter(e=>/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1).length}));
          layout.push({route:route||'login',width,height,...result});
          assert.equal(result.innerScrollers,0,'autenticação usa rolagem do documento');
          if(width>=1280)assert.ok(result.scroll<=height+1,'rolagem artificial: '+(route||'login')+' '+width+'x'+height+' scroll='+result.scroll);
          if((width===1366||width===390))await page.screenshot({path:evidence+'/'+(route||'login')+'-'+width+'.png',fullPage:true});
        }
      }
      fs.writeFileSync('/evidence/layout.json',JSON.stringify(layout,null,2));
      console.log('PASS seis telas de autenticação em nove resoluções, sem overflow horizontal ou rolagem artificial no notebook');
      for(const factor of [1.25,1.5]) {
        const css={width:Math.round(1366/factor),height:Math.round(768/factor)};
        await page.setViewportSize(css);
        for(const route of pages){await navigate(route);await fits('reflow '+factor);const button=page.locator('main .btn').first();if(await button.count()){await button.scrollIntoViewIfNeeded();assert.equal(await button.isVisible(),true);}}
      }
      console.log('PASS reflow equivalente a 125% e 150%, com ações alcançáveis');
      await page.setViewportSize({width:1366,height:768});await navigate('');
      await page.route('**/api/auth/login',r=>r.fulfill({status:503,json:{error:'Indisponível'}}));
      await page.getByLabel('E-mail',{exact:true}).fill('qa-layout@example.test');
      await page.getByLabel('Senha',{exact:true}).fill(crypto.randomBytes(16).toString('hex'));
      const before=await page.getByRole('button',{name:'Acessar painel',exact:true}).boundingBox();
      await page.getByRole('button',{name:'Acessar painel',exact:true}).click();await page.locator('.toast-viewport').getByRole('alert').waitFor();
      const after=await page.getByRole('button',{name:'Acessar painel',exact:true}).boundingBox();
      console.log('MEASURE feedback button shift '+Math.round(after.y-before.y)+'px');
      assert.ok(Math.abs(after.y-before.y)<=1,'feedback comum mantém a posição do botão');
      await axe('login com erro');await page.screenshot({path:evidence+'/login-error.png',fullPage:true});
      await navigate('cadastro');await page.getByRole('button',{name:'Criar conta',exact:true}).click();
      assert.equal(await page.getByLabel('E-mail',{exact:true}).getAttribute('aria-invalid'),'true');await axe('cadastro inválido');
      await navigate('vincular-google');await page.getByLabel('Senha da conta existente',{exact:true}).fill(crypto.randomBytes(16).toString('hex'));
      await page.getByRole('button',{name:'Conectar ao Google',exact:true}).click();await page.locator('.toast-viewport').getByRole('alert').waitFor();
      await axe('vinculação com erro');await page.screenshot({path:evidence+'/link-error.png',fullPage:true});
      await page.setViewportSize({width:320,height:568});await fits('erro mobile');
      await page.getByRole('button',{name:'Conectar ao Google',exact:true}).scrollIntoViewIfNeeded();await axe('vinculação mobile');
      console.log('PASS validação, falhas recuperáveis e axe em autenticação; respostas de falha controladas apenas no teste');
    }
    if(stage==='dashboard') {
      const calendarScripts=[];
      page.on('response',async r=>{try{if(new URL(r.url()).pathname.endsWith('.js')&&(await r.text()).includes('labelDayButton'))calendarScripts.push(new URL(r.url()).pathname);}catch{}});
      const fixture=process.env.E2E_EMAIL && process.env.E2E_PASSWORD ? {email:process.env.E2E_EMAIL,password:process.env.E2E_PASSWORD} : JSON.parse(fs.readFileSync('/credentials/fixture.json','utf8'));
      assert.ok(fixture.email.endsWith('@example.test'),'usar somente conta identificada como teste');
      await navigate('');
      await page.getByLabel('E-mail',{exact:true}).fill(fixture.email);await page.getByLabel('Senha',{exact:true}).fill(fixture.password);
      await page.getByRole('button',{name:'Acessar painel',exact:true}).click();await page.waitForURL('**/dashboard');
      await page.getByRole('heading',{name:'Bem-vindo de volta.',exact:true}).waitFor();
      if(!fixture.accounts)fixture.accounts=await page.evaluate(async()=>{
        const response=await fetch('/api/finance/accounts');if(!response.ok)throw Error('QA accounts unavailable');
        const data=await response.json();const result=data.accounts.filter(a=>a.name.startsWith('QA UI ')&&!a.archived_at).slice(0,2);
        while(result.length<2){const r=await fetch('/api/finance/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QA UI '+(result.length?'reserva':'corrente'),type:result.length?'savings':'checking',opening_balance_cents:50000})});if(r.status!==201)throw Error('QA account creation failed');result.push(await r.json());}return result;
      });
      for(const [width,height] of sizes) {
        await page.setViewportSize({width,height});await fits('dashboard '+width);
        assert.equal(await page.locator('.summary-value').evaluateAll(es=>es.every(e=>e.scrollWidth<=e.clientWidth+1)),true);
        if(width>=1280)assert.equal(await page.locator('.desktop-sidebar').evaluate(e=>e.scrollHeight<=e.clientHeight+1),true,'sidebar sem rolagem artificial em '+width+'x'+height);
      }
      await page.setViewportSize({width:1366,height:768});
      await page.getByRole('button',{name:'Escolher período',exact:true}).click();
      const period=page.getByRole('dialog',{name:'Escolha o período',exact:true});
      await period.getByLabel('De',{exact:true}).fill('13/11/2026');
      await period.getByLabel('Até',{exact:true}).fill('30/11/2026');
      assert.equal(calendarScripts.length,0,'calendário não integra os scripts iniciais do dashboard');
      await period.getByRole('button',{name:'Abrir calendário: De',exact:true}).click();
      const calendar=page.getByRole('dialog',{name:'Calendário: De',exact:true});await calendar.getByRole('button',{name:'Próximo mês',exact:true}).waitFor();
      await page.waitForTimeout(100);
      assert.ok(calendarScripts.length>0,'calendário carregado sob demanda');
      console.log('MEASURE calendar lazy resources '+JSON.stringify(await page.evaluate(paths=>performance.getEntriesByType('resource').filter(r=>paths.some(p=>r.name.endsWith(p))).map(r=>({decodedBytes:r.decodedBodySize,transferredBytes:r.transferSize})),calendarScripts)));
      await page.waitForFunction(()=>document.activeElement?.classList.contains('rdp-day_button'));
      await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');await calendar.waitFor({state:'hidden'});
      assert.equal(await period.getByLabel('De',{exact:true}).inputValue(),'14/11/2026');
      assert.equal(await period.isVisible(),true,'selecionar dia mantém período aberto');
      await period.getByRole('button',{name:'Abrir calendário: De',exact:true}).click();
      await calendar.getByRole('button',{name:'Próximo mês',exact:true}).click();
      assert.ok((await calendar.innerText()).toLowerCase().includes('dezembro'));
      await calendar.getByRole('button',{name:'Mês anterior',exact:true}).click();
      const geometry=await calendar.evaluate(e=>{const r=e.getBoundingClientRect();const trigger=document.querySelector('button[aria-label="Abrir calendário: De"]').getBoundingClientRect();return {popupLeft:r.left,triggerLeft:trigger.left,position:e.style.cssText,computedPosition:getComputedStyle(e).position}});
      console.log('MEASURE calendar geometry '+JSON.stringify(geometry));
      assert.ok(Math.abs(geometry.popupLeft-geometry.triggerLeft)<=350,'calendário próximo ao campo');
      await axe('calendário aberto');await page.screenshot({path:evidence+'/calendar-desktop.png',fullPage:true});
      await page.keyboard.press('Escape');await calendar.waitFor({state:'hidden'});assert.equal(await period.isVisible(),true);
      await Promise.all([page.waitForResponse(r=>r.url().includes('/dashboard/summary?')&&new URL(r.url()).searchParams.get('from')==='2026-11-14'),period.getByRole('button',{name:'Aplicar período',exact:true}).click()]);
      await page.getByRole('button',{name:'Escolher período',exact:true}).click();
      const committed=await period.getByLabel('De',{exact:true}).inputValue();await period.getByLabel('De',{exact:true}).fill('01/12/2026');
      await period.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'Escolher período',exact:true}).click();
      assert.equal(await period.getByLabel('De',{exact:true}).inputValue(),committed);
      await period.getByLabel('De',{exact:true}).fill('31/02/2026');await period.getByRole('button',{name:'Aplicar período',exact:true}).click();
      await period.getByRole('alert').waitFor();assert.equal(await period.getByLabel('De',{exact:true}).getAttribute('aria-invalid'),'true');
      await period.getByRole('button',{name:'Abrir calendário: De',exact:true}).click();
      await calendar.locator('.rdp-day:not(.rdp-outside) .rdp-day_button').filter({hasText:/^14$/}).click();
      await period.getByRole('alert').waitFor({state:'hidden'});
      await period.getByRole('button',{name:'Cancelar',exact:true}).click();
      for(const [width,height] of [[1366,600],[390,844],[320,568]]){
        await page.setViewportSize({width,height});await page.getByRole('button',{name:'Escolher período',exact:true}).click();
        await period.getByRole('button',{name:'Abrir calendário: Até',exact:true}).click();
        const popup=page.getByRole('dialog',{name:'Calendário: Até',exact:true});await popup.locator('.rdp-day_button').first().waitFor();
        await page.waitForFunction(()=>[...document.querySelectorAll('.calendar-popover:popover-open')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}));
        await page.screenshot({path:evidence+'/calendar-'+width+'.png',fullPage:true});await page.keyboard.press('Escape');await page.keyboard.press('Escape');
      }
      console.log('PASS calendário por teclado, datas brasileiras, Apply/Cancelar, intervalo e popovers em notebook baixo/mobile');
      await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
      await page.locator('.mobile-drawer').getByRole('button',{name:'Transferências',exact:true}).click();
      const transfer=page.locator('#secao-transferencias');await transfer.getByRole('button',{name:'Transferir',exact:true}).scrollIntoViewIfNeeded();
      const gap=await transfer.evaluate(e=>{const text=e.querySelector('.form-help').getBoundingClientRect(),button=[...e.querySelectorAll('button')].find(b=>b.textContent.trim()==='Transferir').getBoundingClientRect();return button.top-text.bottom});
      assert.ok(gap>=16,'espaço entre texto e botão');await page.screenshot({path:evidence+'/transfer-mobile.png',fullPage:true});await axe('transferências mobile');
      await transfer.getByRole('combobox',{name:'Conta de origem',exact:true}).selectOption(fixture.accounts[0].id);
      await transfer.getByRole('combobox',{name:'Conta de destino',exact:true}).selectOption(fixture.accounts[1].id);
      await transfer.getByRole('textbox',{name:'Valor a transferir em R$',exact:true}).fill('10,00');
      await transfer.getByRole('textbox',{name:'Data da transferência',exact:true}).fill('15/11/2026');
      const beforeTotal=await page.evaluate(async()=>{const r=await fetch('/api/finance/accounts');const d=await r.json();return d.accounts.filter(a=>!a.archived_at).reduce((n,a)=>n+a.balance_cents,0)});
      const [savedTransfer]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/finance/transfers')&&r.status()===201),transfer.getByRole('button',{name:'Transferir',exact:true}).click()]);
      assert.equal(savedTransfer.request().postDataJSON().occurred_on,'2026-11-15','payload mantém a data digitada');
      await page.getByRole('status').filter({hasText:'Operação concluída.'}).waitFor();
      const afterTotal=await page.evaluate(async()=>{const r=await fetch('/api/finance/accounts');const d=await r.json();return d.accounts.filter(a=>!a.archived_at).reduce((n,a)=>n+a.balance_cents,0)});
      assert.equal(afterTotal,beforeTotal);
      console.log('PASS transferência real entre contas descartáveis com data civil, sem alterar o total disponível');
      await page.setViewportSize({width:1366,height:768});await page.locator('.desktop-sidebar').getByRole('button',{name:'Visão geral',exact:true}).click();
      await page.route('**/api/auth/profile',async r=>{const upstream=await r.fetch();const data=await upstream.json();await r.fulfill({json:{...data,name:'Gustavo Ferreira'}})});
      await page.reload({waitUntil:'networkidle'});await page.getByRole('heading',{name:'Bem-vindo de volta, Gustavo.',exact:true}).waitFor();
      await page.unroute('**/api/auth/profile');
      await page.route('**/api/auth/profile',async r=>{const upstream=await r.fetch();const data=await upstream.json();await r.fulfill({json:{...data,name:'G'.repeat(120)+' Silva'}})});
      await page.setViewportSize({width:320,height:568});await page.reload({waitUntil:'networkidle'});await fits('saudação extensa');
      assert.ok((await page.locator('h1').innerText()).includes('G'.repeat(120)),'nome completo permanece disponível');
      await page.setViewportSize({width:1366,height:768});
      await page.unroute('**/api/auth/profile');await page.reload({waitUntil:'networkidle'});await page.getByRole('heading',{name:'Bem-vindo de volta.',exact:true}).waitFor();
      console.log('PASS saudação condicional com nome fornecido no teste e fallback para o perfil real sem nome');
      await axe('dashboard');await page.screenshot({path:evidence+'/dashboard-desktop.png',fullPage:true});
      const touch=await browser.newContext({storageState:await context.storageState(),locale:'pt-BR',timezoneId:'Pacific/Auckland',viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      const mobile=await touch.newPage();await mobile.goto(base+'/dashboard',{waitUntil:'networkidle'});
      await mobile.getByRole('button',{name:'Escolher período',exact:true}).tap();const range=mobile.getByRole('dialog',{name:'Escolha o período',exact:true});
      await range.getByLabel('De',{exact:true}).fill('08/03/2026');await range.getByLabel('Até',{exact:true}).fill('10/03/2026');
      await range.getByRole('button',{name:'Abrir calendário: De',exact:true}).tap();
      const dates=mobile.getByRole('dialog',{name:'Calendário: De',exact:true});await dates.locator('.rdp-day:not(.rdp-outside) .rdp-day_button').filter({hasText:/^8$/}).tap();
      assert.equal(await range.getByLabel('De',{exact:true}).inputValue(),'08/03/2026');
      await Promise.all([mobile.waitForResponse(r=>r.url().includes('/dashboard/summary?')&&new URL(r.url()).searchParams.get('from')==='2026-03-08'),range.getByRole('button',{name:'Aplicar período',exact:true}).tap()]);
      await touch.close();console.log('PASS interação touch emulada e payload de data preservado no fuso Pacific/Auckland');
    }
    assert.deepEqual(errors,[],'sem erros JavaScript');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
