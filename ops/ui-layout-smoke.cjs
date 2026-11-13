const {chromium}=require('/tmp/ui-review/node_modules/playwright');
const AxeBuilder=require('/tmp/ui-review/node_modules/@axe-core/playwright').default;
const assert=require('node:assert/strict');
const base=process.env.E2E_BASE_URL||'http://localhost:3000';
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const context=await browser.newContext({viewport:{width:1440,height:900},locale:'pt-BR',reducedMotion:'reduce'});
    const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/api/finance/dashboard/summary?*',async route=>{
      const upstream=await route.fetch();const data=await upstream.json();
      await route.fulfill({json:{...data,balance_cents:123424200,income_cents:45353535300,expense_cents:3453918384653,net_cents:-3408564849353}});
    });
    await page.goto(base+'/');
    await page.getByLabel('E-mail',{exact:true}).fill(process.env.E2E_EMAIL);
    await page.getByLabel('Senha',{exact:true}).fill(process.env.E2E_PASSWORD);
    await page.getByRole('button',{name:'Acessar painel',exact:true}).click();
    await page.waitForURL('**/dashboard');
    await page.getByText('-R$ 34.085.648.493,53',{exact:true}).first().waitFor();
    async function noOverflow(label) {
      await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,null,{timeout:2000});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label);
    }
    async function accessible(label) {
      const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
      if(result.violations.length)console.log(JSON.stringify(result.violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}))));
      assert.equal(result.violations.length,0,label);
    }
    async function moneyFits() {
      assert.equal(await page.locator('.summary-value').evaluateAll(elements=>elements.every(element=>element.scrollWidth<=element.clientWidth+1)),true,'valores devem caber integralmente nos cards');
    }
    for(const [width,height] of [[1536,864],[1366,768],[1280,600],[1024,600],[768,720],[390,844],[320,568]]) {
      await page.setViewportSize({width,height});await noOverflow('viewport '+width);await moneyFits();
      const trigger=page.getByRole('button',{name:'Escolher período',exact:true});await trigger.click();
      const popup=page.getByRole('dialog',{name:'Escolha o período',exact:true});await popup.waitFor();
      await page.waitForFunction(()=>{const popup=document.querySelector('.header-popover:popover-open');if(!popup)return false;const rect=popup.getBoundingClientRect();return rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight+1});
      const apply=popup.getByRole('button',{name:'Aplicar período',exact:true});await apply.scrollIntoViewIfNeeded();
      assert.equal(await apply.evaluate(element=>{const rect=element.getBoundingClientRect();return element.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))}),true,'popover acima dos cards');
      await page.keyboard.press('Escape');await popup.waitFor({state:'hidden'});
      assert.equal(await trigger.evaluate(element=>element===document.activeElement),true,'Escape retorna o foco');
    }
    console.log('PASS valores em bilhões completos, menus abertos acima dos cards e limites em sete viewports');
    await page.setViewportSize({width:1440,height:900});
    await page.getByRole('button',{name:'Escolher período',exact:true}).click();
    await page.getByRole('button',{name:'Menu da sua conta',exact:true}).click();
    assert.equal(await page.locator('.header-popover:popover-open').count(),1,'somente um menu aberto');
    const user=page.getByRole('group',{name:'Opções da conta',exact:true});await user.getByRole('link',{name:'Configurações',exact:true}).click();
    await page.waitForURL('**/configuracoes');
    await page.getByRole('heading',{name:'Segurança da conta',exact:true}).waitFor();
    await page.locator('.settings-profile dd').filter({hasText:process.env.E2E_EMAIL}).waitFor();
    assert.equal(await page.locator('.desktop-sidebar').getByRole('link',{name:'Configurações',exact:true}).getAttribute('aria-current'),'page');
    await accessible('configurações desktop');
    await page.screenshot({path:'/evidence/settings-desktop.png',fullPage:true});
    await page.getByLabel('Senha atual',{exact:true}).fill('test-not-submitted');
    await page.getByLabel('Nova senha',{exact:true}).fill('Alteracao123!');
    await page.getByLabel('Confirmar nova senha',{exact:true}).fill('Diferente123!');
    await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();
    assert.equal(await page.getByLabel('Confirmar nova senha',{exact:true}).getAttribute('aria-invalid'),'true');
    assert.equal(await page.getByLabel('Confirmar nova senha',{exact:true}).evaluate(element=>element===document.activeElement),true);
    await page.locator('.desktop-sidebar').getByRole('button',{name:'Minhas contas',exact:true}).click();
    const discard=page.getByRole('dialog',{name:'Descartar alterações de senha?',exact:true});await discard.waitFor();
    await discard.getByRole('button',{name:'Cancelar',exact:true}).click();
    await discard.waitFor({state:'hidden'});
    assert.equal(new URL(page.url()).pathname,'/configuracoes');
    assert.equal(await page.getByLabel('Senha atual',{exact:true}).inputValue(),'test-not-submitted','cancelar navegação preserva os campos');
    await page.getByRole('button',{name:'Limpar campos',exact:true}).click();
    await page.route('**/api/auth/profile',route=>route.fulfill({status:503,json:{error:'indisponível'}}));
    await page.getByRole('button',{name:'Atualizar dados',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Não foi possível carregar suas configurações'}).waitFor();
    await page.unroute('**/api/auth/profile');
    await page.getByRole('button',{name:'Atualizar dados',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Não foi possível carregar suas configurações'}).waitFor({state:'hidden'});
    await page.setViewportSize({width:390,height:844});await noOverflow('configurações mobile');await accessible('configurações mobile');
    await page.screenshot({path:'/evidence/settings-mobile.png',fullPage:true});
    await page.getByRole('button',{name:'Sair de todos os dispositivos',exact:true}).click();
    const confirmation=page.getByRole('dialog',{name:'Sair de todos os dispositivos?',exact:true});await confirmation.waitFor();
    await page.keyboard.press('Escape');await confirmation.waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
    await page.locator('.mobile-drawer').getByRole('button',{name:'Minhas contas',exact:true}).click();
    await page.getByRole('heading',{name:'Minhas contas',level:1,exact:true}).waitFor();
    console.log('PASS configurações com shell compartilhado, validação, confirmação e navegação de volta à seção escolhida');
    await page.setViewportSize({width:1280,height:540});
    const sidebar=page.locator('.desktop-sidebar');
    await sidebar.getByRole('button',{name:'Sair',exact:true}).scrollIntoViewIfNeeded();
    assert.equal(await sidebar.getByRole('button',{name:'Sair',exact:true}).evaluate(element=>{const rect=element.getBoundingClientRect(),aside=element.closest('aside').getBoundingClientRect();return rect.bottom<=aside.bottom&&rect.top>=aside.top&&rect.bottom<=innerHeight}),true,'Sair precisa ser alcançável em notebook baixo');
    await page.screenshot({path:'/evidence/sidebar-short.png',fullPage:true});
    await page.getByRole('button',{name:'Visão geral',exact:true}).click();
    await page.getByRole('button',{name:'Escolher período',exact:true}).click();
    const period=page.getByRole('dialog',{name:'Escolha o período',exact:true});
    await period.getByLabel('De',{exact:true}).fill('2026-12-01');await period.getByLabel('Até',{exact:true}).fill('2026-11-01');
    await period.getByRole('button',{name:'Aplicar período',exact:true}).click();
    await period.getByRole('alert').waitFor();
    await page.screenshot({path:'/evidence/period-short.png',fullPage:true});
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:1440,height:900});await accessible('dashboard com valores altos');
    await page.screenshot({path:'/evidence/dashboard-large-values.png',fullPage:true});
    await sidebar.getByRole('button',{name:'Sair',exact:true}).click();await page.waitForURL(base+'/');
    assert.deepEqual(errors,[]);
    console.log('PASS sidebar em viewport curto, período inválido recuperável, axe e ausência de erros JavaScript');
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
