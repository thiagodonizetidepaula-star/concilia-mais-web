'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Carteira começa sem cartões e limita resultado a um cartão selecionado',()=>{
 const s=read('client-wallet.js');
 assert.match(s,/const matching=term\?list\.filter/);
 assert.match(s,/const chosen=selectedId\?matching\.find/);
 assert.match(s,/chosen\?card\(chosen\)/);
 assert.doesNotMatch(s,/filtered\.map\(card\)/);
 assert.match(s,/id="walletPick"/);
 assert.match(s,/if\(!available\(\)\.some/);
});
test('CRM mantém busca visível, filtros e agenda recolhidos, lista paginada',()=>{
 const s=read('crm.js');
 assert.match(s,/crm-filter-primary/);
 assert.match(s,/crm-advanced-filter/);
 assert.match(s,/crm-extra-panel/);
 assert.match(s,/rows\.slice\(0,crmShown\)/);
 assert.match(s,/crmShown\+=12/);
 assert.match(s,/data-crm-filter="period"/);
 assert.match(s,/data-crm-filter="status"/);
});
test('Visão geral mantém KPI e remove relatório visual, sem apagar dados',()=>{
 const html=read('index.html'),ui=read('romeiro-dashboard.js');
 assert.match(html,/class="romeiro-ledger-board" hidden aria-hidden="true"/);
 for(const id of ['uiTotal','uiConciliados','uiPendentes','uiDivergentes'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(ui,/\.romeiro-ledger-board'\)\?\.hidden/);
 assert.match(read('romeiro-dashboard.css'),/\.romeiro-ledger-board\[hidden\]\{display:none!important\}/);
});
test('render de telas pesadas é seletivo e navegação preserva renderização',()=>{
 const s=read('app.js');
 assert.match(s,/if\(active==='carteira'\)window\.ConciliaWallet\?\.render\(\)/);
 assert.match(s,/if\(active==='crm'\)window\.ConciliaCRM\?\.render\(\)/);
 assert.match(s,/if\(active==='movimentos'\)renderMovements\(\)/);
 assert.match(s,/if\(active==='conciliacao'\)/);
 assert.match(s,/function showPage\(page\)/);
});
