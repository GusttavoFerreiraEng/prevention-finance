// Somente leitura: nenhuma credencial ou chamada ao provedor Google.
const {chromium}=require('/tmp/ui-review/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.E2E_BASE_URL||'http://localhost:3000';
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];page.on('pageerror',e=>errors.push(e.name));
    const response=await page.goto(base+'/swagger',{waitUntil:'networkidle'});
    if(process.env.E2E_PRODUCTION==='1'){
      assert.equal(response.status(),404,'Swagger deve continuar indisponível em produção');
      console.log('PASS documentação indisponível em produção');return;
    }
    assert.equal(response.status(),200);
    await page.locator('.swagger-ui .info .title').filter({hasText:'Prevention Finance API'}).waitFor();
    assert.equal(await page.locator('.opblock-get').count(),4);
    const spec=await page.request.get(base+'/openapi-finance.yaml');assert.equal(spec.status(),200);
    await page.locator('.opblock-get .opblock-summary').first().click();
    await page.locator('.opblock-get').first().getByRole('button',{name:'Try it out',exact:true}).click();
    const [read]=await Promise.all([
      page.waitForResponse(r=>new URL(r.url()).pathname==='/api/finance/accounts'&&r.request().method()==='GET'),
      page.locator('.opblock-get').first().getByRole('button',{name:'Execute',exact:true}).click(),
    ]);
    assert.equal(read.status(),401,'sem sessão, a leitura deve ser recusada pelo BFF');
    assert.ok((read.headers()['content-type']||'').includes('application/json'));
    await page.locator('.live-responses-table').waitFor();
    assert.equal(await page.getByText('Failed to fetch',{exact:false}).count(),0);
    await page.screenshot({path:'/evidence/swagger-development.png',fullPage:true});
    await page.goto(base+'/',{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'Acessar painel',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS Swagger atualizado, OpenAPI carregado, Try it out via BFF com 401 controlado e tela de acesso preservada');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
