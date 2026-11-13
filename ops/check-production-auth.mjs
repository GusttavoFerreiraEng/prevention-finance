import assert from 'node:assert/strict';
const base='http://auth-api:5000';
let ready=false;
for(let attempt=0;attempt<15;attempt++) {
  try { if((await fetch(base+'/health',{signal:AbortSignal.timeout(2000)})).ok){ready=true;break} } catch {}
  await new Promise(resolve=>setTimeout(resolve,500));
}
assert.ok(ready,'Auth API de produção não iniciou com o usuário limitado');
const providers=await (await fetch(base+'/api/v1/auth/providers')).json();
assert.equal(providers.google,true);assert.equal(providers.local,false);
for(const action of ['login','register','forgot-password','reset-password','confirm-email','change-password']) {
  const response=await fetch(base+'/api/v1/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(response.status,410,action);
}
assert.equal((await fetch(base+'/api/v1/auth/refresh',{method:'POST'})).status,401);
console.log('PASS Auth API Production inicia sem SMTP, com usuário limitado, GoogleOnly e endpoints legados encerrados.');
