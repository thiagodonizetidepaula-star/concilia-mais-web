#!/usr/bin/env node
'use strict';
// Smoke test PUBLICO, somente arquivos estáticos. Não faz login nem acessa clientes.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {setTimeout:sleep}=require('node:timers/promises');
const base='https://concilia-mais-web.onrender.com';
async function get(path){
 const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),12000);
 try {
  const res=await fetch(base+path,{signal:controller.signal,redirect:'follow',headers:{'cache-control':'no-cache'}});
  assert.equal(res.status,200,path+' não respondeu 200');
  const type=res.headers.get('content-type')||'';
  assert.match(type,/text\/html|javascript|text\/css/i,path+' retornou MIME inesperado: '+type);
  const body=await res.text();
  assert.ok(body.length>100,path+' retornou arquivo vazio');
  return body;
 }finally{clearTimeout(stop);}
}
async function check(){
 const html=await get('/');
 assert.match(html,/ConCiliar\+PLUS/,'Identidade oficial não encontrada');
 assert.equal((html.match(/id="conciliaBI"/g)||[]).length,1,'BI duplicado no HTML');
 assert.match(html,/<details id="biDetails"/,'BI recolhido ausente');
 assert.match(html,/class="romeiro-ledger-board" hidden aria-hidden="true"/,'Relatório anterior pode estar visível');
 const scripts=[...html.matchAll(/<script[^>]+src="(\.\/[^"]+)"/g)].map(m=>m[1]);
 for(const needed of ['app.js','cloud.js','dashboard-bi.js','dashboard-bi-metrics.js','productivity-manual-v2.js']){
  const ref=scripts.find(x=>x.split(/[/?]/).includes(needed));
  assert.ok(ref,'Script essencial não incluído: '+needed);
  const content=await get('/'+ref.replace(/^\.\//,''));
  assert.ok(content.length>300,needed+' incompleto');
  if(needed==='productivity-manual-v2.js'){
   assert.ok(!content.includes('id="conciliaBI"'),'Produtividade duplica BI');
   assert.ok(content.includes('openBIDashboards'),'Link de produtividade ausente');
  }
  if(needed==='app.js')assert.match(content,/function renderBIDemand\(/,'Renderização sob demanda ausente');
 }
 const css=[...html.matchAll(/<link[^>]+href="(\.\/[^"]+\.css(?:\?[^"]*)?)"/g)].map(m=>m[1]);
 assert.ok(css.some(x=>x.includes('dashboard-bi.css')),'Estilos BI não registrados');
 await get('/'+css.find(x=>x.includes('dashboard-bi.css')).replace(/^\.\//,''));
 return {ok:true,checks:['HTTP','MIME','marca','BI único','BI sob demanda','scripts essenciais','CSS','relatório antigo oculto'],scope:'somente arquivos públicos, sem autenticação ou dados corporativos'};
}
async function main(){
 let last;
 for(let i=0;i<6;i++){
  try {const r=await check();console.log('PRODUÇÃO HTTP SMOKE APROVADO:',JSON.stringify(r));return;}
  catch(err){last=err;if(i<5)await sleep(4000);}
 }
 throw last;
}
if(require.main===module)main().catch(err=>{console.error('SMOKE NÃO APROVADO:',err.message);process.exitCode=1;});
module.exports={check};
