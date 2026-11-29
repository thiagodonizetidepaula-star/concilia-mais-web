'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
test('apenas um container de BI, na Visão Geral',()=>{
 const html=read('index.html'),manual=read('productivity-manual-v2.js');
 assert.equal((html.match(/id="conciliaBI"/g)||[]).length,1);
 assert.equal((manual.match(/id="conciliaBI"/g)||[]).length,0);
 assert.match(html,/<details id="biDetails"/);
 assert.match(manual,/id="openBIDashboards"/);
 assert.match(manual,/showPage\('visao'\)/);
 assert.match(manual,/details\.open=true/);
});
test('BI preserva renderização sob demanda, relatório operacional antigo continua escondido',()=>{
 const html=read('index.html'),app=read('app.js');
 assert.match(html,/class="romeiro-ledger-board" hidden aria-hidden="true"/);
 assert.match(app,/if\(document\.querySelector\('#biDetails'\)\?\.open\)renderBIDemand\(\)/);
 assert.doesNotMatch(app,/if\(active==='produtividade'\)window\.ConciliaBI/);
});
