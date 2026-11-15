const { chromium, webkit } = require('/tmp/ui-review/node_modules/playwright');
const AxeBuilder = require('/tmp/ui-review/node_modules/@axe-core/playwright').default;
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const base = process.env.E2E_BASE_URL || 'http://localhost:3000';
const evidence='/evidence/toasts';
(async()=>{
  fs.mkdirSync(evidence,{recursive:true});
  for(const engine of [chromium,webkit]) {
    const browser=await engine.launch({headless:true,...(engine===chromium?{args:['--no-sandbox']}:{})});
    try {
      const context=await browser.newContext({locale:'pt-BR',viewport:{width:1366,height:768},reducedMotion:'reduce'});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await page.route('**/api/auth/providers',r=>r.fulfill({json:{local:true,google:true}}));
      await page.route('**/api/auth/login',r=>r.fulfill({status:401,json:{message:'E-mail ou senha inválidos.'}}));
      async function loginPage(width,height) {
        await page.setViewportSize({width,height});await page.goto(base+'/',{waitUntil:'networkidle'});
        await page.getByRole('button',{name:'Acessar painel',exact:true}).waitFor();
        await page.evaluate(()=>document.fonts.ready);
      }
      async function popupFits() {
        await page.waitForFunction(()=>{const t=document.querySelector('.toast-viewport:popover-open');if(!t)return false;const r=t.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      }
      for(const [width,height] of [[1366,768],[390,844],[320,568]]) {
        await loginPage(width,height);
        const form=page.locator('.login-form'),button=form.getByRole('button',{name:'Acessar painel',exact:true});
        const gap=await form.evaluate(f=>f.querySelector('button[type="submit"]').getBoundingClientRect().top-f.querySelector('a').getBoundingClientRect().bottom);
        assert.ok(gap>=8&&gap<=24,'botão deve ficar perto dos campos');
        await page.getByLabel('E-mail',{exact:true}).fill('qa-toast@example.test');
        await page.getByLabel('Senha',{exact:true}).fill(crypto.randomBytes(12).toString('hex'));
        await button.focus();
        const before=await button.evaluate(e=>e.getBoundingClientRect().top+scrollY);
        await button.click();const error=page.locator('.toast-error');await error.waitFor();await popupFits();
        const after=await button.evaluate(e=>e.getBoundingClientRect().top+scrollY);
        assert.ok(Math.abs(after-before)<=1,'a mensagem não desloca o formulário');
        assert.equal(await form.getByRole('alert').count(),0);
        assert.equal(await page.locator('.toast-viewport').evaluate(e=>e.contains(document.activeElement)),false,'notificação não rouba foco');
        assert.equal(await error.getAttribute('role'),'alert');
        await page.screenshot({path:`${evidence}/${engine.name()}-login-${width}.png`,fullPage:true});
        const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
        if(axe.violations.length)console.log(JSON.stringify(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))));
        assert.equal(axe.violations.length,0,'axe do aviso no login');
        await error.getByRole('button',{name:'Fechar mensagem',exact:true}).focus();await page.keyboard.press('Escape');
        await error.waitFor({state:'hidden'});assert.equal(await button.evaluate(e=>e===document.activeElement),true,'fechar devolve o foco');
        await page.getByLabel('E-mail',{exact:true}).fill('qa-outro@example.test');
        assert.equal(await page.locator('.toast-error').count(),0,'digitar não reabre uma mensagem fechada');
        await button.click();await error.waitFor();assert.equal(await page.locator('.toast-error').count(),1,'tentativa repetida não duplica aviso');
      }
      console.log('PASS '+engine.name()+': botão elevado, toast superior, fechamento, foco, deduplicação e axe em notebook/390/320');
      await page.evaluate(()=>{const d=document.createElement('dialog');d.setAttribute('aria-label','Diálogo de teste');const b=document.createElement('button');b.textContent='Cancelar teste';b.onclick=()=>d.close();d.append(b);document.body.append(d);d.showModal()});
      const modal=page.getByRole('dialog',{name:'Diálogo de teste',exact:true});
      await modal.locator('.toast-viewport:popover-open').waitFor();
      await modal.getByRole('button',{name:'Fechar mensagem',exact:true}).click();
      assert.equal(await modal.isVisible(),true,'fechar aviso não fecha confirmação');
      assert.equal(await modal.getByRole('button',{name:'Cancelar teste',exact:true}).evaluate(e=>e===document.activeElement),true);
      await modal.getByRole('button',{name:'Cancelar teste',exact:true}).click();
      console.log('PASS '+engine.name()+': aviso continua interativo na top layer dentro de modal');
      await page.route('**/api/auth/forgot-password',r=>r.fulfill({json:{message:'ok'}}));
      await page.goto(base+'/recuperar-senha',{waitUntil:'networkidle'});
      const links=page.locator('.auth-links');
      const edges=await links.evaluate(n=>({left:n.firstElementChild.getBoundingClientRect().left-n.getBoundingClientRect().left,right:n.getBoundingClientRect().right-n.lastElementChild.getBoundingClientRect().right}));
      assert.ok(Math.abs(edges.left)<=1&&Math.abs(edges.right)<=1,'links nas duas extremidades');
      await page.getByLabel('E-mail',{exact:true}).fill('qa-toast@example.test');
      await page.getByRole('button',{name:'Enviar instruções',exact:true}).click();
      const success=page.locator('.toast-success');await success.waitFor();await popupFits();
      await page.screenshot({path:`${evidence}/${engine.name()}-recovery.png`,fullPage:true});
      if(engine===chromium) {
        await success.hover();await page.waitForTimeout(6500);assert.equal(await success.isVisible(),true,'hover pausa o prazo');
        await success.getByRole('button',{name:'Fechar mensagem',exact:true}).focus();await page.mouse.move(0,0);
        await page.waitForTimeout(6500);assert.equal(await success.isVisible(),true,'foco pausa o prazo');
        await links.getByRole('link',{name:'Voltar para entrar',exact:true}).focus();
        await success.waitFor({state:'hidden',timeout:8000});
        assert.ok((await page.locator('.auth-card-heading p').innerText()).includes('Se houver uma conta'),'instrução importante permanece após fechar o aviso');
        console.log('PASS sucesso com prazo, pausa por hover/foco e orientação persistente');
      }
      await page.route('**/api/auth/providers',r=>r.fulfill({status:503,json:{error:'indisponível'}}));
      await page.goto(base+'/',{waitUntil:'networkidle'});
      const retry=page.locator('.toast-error').getByRole('button',{name:'Tentar novamente',exact:true});await retry.waitFor();
      await page.unroute('**/api/auth/providers');await page.route('**/api/auth/providers',r=>r.fulfill({json:{local:true,google:true}}));
      await retry.click();await page.getByRole('button',{name:'Acessar painel',exact:true}).waitFor();
      assert.deepEqual(errors,[]);
      console.log('PASS '+engine.name()+': ação Tentar novamente no aviso recupera o formulário');
    } finally {await browser.close();}
  }
})().catch(e=>{console.error(e);process.exit(1)});
