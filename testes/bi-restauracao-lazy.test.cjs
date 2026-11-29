'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
test('Visão Geral inclui BI opcional e mantém relatório operacional oculto',()=>{
 const html=read('index.html');
 const p=html.indexOf('<section class="page visible" id="p-visao">');
 const end=html.indexOf('<section class="page" id="p-carteira">',p);
 assert.ok(p>=0&&end>p);
 const view=html.slice(p,end);
 assert.match(view,/<details id="biDetails" class="ui-workflow-details bi-on-demand"/);
 assert.match(view,/<div id="conciliaBI" aria-live="polite"><\/div>/);
 assert.match(view,/class="romeiro-ledger-board" hidden aria-hidden="true"/);
 assert.ok(!view.includes('<details id="biDetails" open'),'BI não pode abrir automaticamente');
});
test('renderização BI é preguiçosa e limitada à Visão Geral',()=>{
 const s=read('app.js'),start=s.indexOf('function renderBIDemand()'),end=s.indexOf('function renderDashboard()',start);
 assert.ok(start>=0&&end>start);
 const block=s.slice(start,end);
 assert.match(block,/if\(!details\?\.open\)return/);
 assert.match(block,/window\.ConciliaBI\?\.render/);
 assert.match(block,/e\.target\.open&&document\.querySelector\('#p-visao'\)\?\.classList\.contains\('visible'\)/);
 const view=s.slice(s.indexOf("if(active==='visao'){"),s.indexOf("if(active==='importar')"));
 assert.match(view,/if\(document\.querySelector\('#biDetails'\)\?\.open\)renderBIDemand\(\)/);
 assert.ok(!view.includes("window.ConciliaBI?.render("));
});
test('estilos e scripts reais de BI permanecem carregados e sem duplicidade',()=>{
 const html=read('index.html');
 for(const name of ['dashboard-bi-metrics.js','dashboard-bi.js','dashboard-bi.css']){
  assert.equal((html.match(new RegExp(name.replaceAll('.','\\.'),'g'))||[]).length,1,name);
 }
 assert.match(html,/dashboard-bi\.js\?v=20261129-lazy-restore01/);
});
