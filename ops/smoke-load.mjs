import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

export async function runSmoke({url='http://localhost:3000/api/health',cookie='',requests=50,concurrency=5}={}) {
  const target=new URL(url);
  if(!['localhost','127.0.0.1','web','finance-api'].includes(target.hostname)&&process.env.ALLOW_REMOTE_LOAD!=='1') throw new Error('Confirme ALLOW_REMOTE_LOAD=1 para testar um ambiente externo.');
  const timings=[];let failures=0;let next=0;
  await Promise.all(Array.from({length:concurrency},async()=>{
    while(next++<requests){
      const begin=performance.now();
      try{const response=await fetch(url,{headers:cookie?{Cookie:cookie}:{},signal:AbortSignal.timeout(10000)});await response.arrayBuffer();if(!response.ok)failures++}catch{failures++}
      timings.push(performance.now()-begin);
    }
  }));
  timings.sort((a,b)=>a-b);
  const result={requests:timings.length,concurrency,failures,p95_ms:Math.round(timings[Math.ceil(timings.length*.95)-1]),max_ms:Math.round(timings.at(-1))};
  console.log(JSON.stringify(result));
  assert.equal(failures,0,'Verificação básica apresentou falhas');
  return result;
}
if(!process.argv[1]||import.meta.url===pathToFileURL(process.argv[1]).href) await runSmoke({url:process.env.SMOKE_URL});
// Verificação básica local. Não representa capacidade máxima de produção.
