'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../core.js'),Excel=require('../excel-export.js');
const period='2026-11';
function company(){
 const m=(id,day,status,cp,suggestion)=>({id,date:'2026-11-'+day,cents:-10000,history:'PIX SAIDA '+id,accountId:'itau',origin:'itau.csv',line:id,status,counterpart:cp||'',suggested:suggestion||''});
 return {id:'synthetic',name:'FICTICIA',cnpj:'00000000000000',plan:[{code:'536',analytic:true},{code:'192',analytic:true},{code:'479',analytic:true}],accounts:[{id:'itau',chartCode:'536',bank:'Itaú'}],
 movements:[m('suggested','05','PENDENTE','', '192'),m('confirmed','06','CONFIRMADO','192',''),m('pending','07','PENDENTE','','')],ledger:[],transfers:[],taxSplits:[],imports:[]};
}
const get=(r,n)=>r.sheets.find(x=>x.name===n).rows;
test('Extrato_Classificado inclui todos os lançamentos sem impor código sugerido',()=>{
 const c=company(),r=Excel.report(Core,c,period),rows=get(r,'Extrato_Classificado');
 assert.equal(rows.length,4);
 const suggested=rows.find(x=>x[4]==='PIX SAIDA suggested');
 const confirmed=rows.find(x=>x[4]==='PIX SAIDA confirmed');
 const pending=rows.find(x=>x[4]==='PIX SAIDA pending');
 assert.deepEqual(suggested.slice(1,3),['','536'],'sem confirmar, código do banco apenas');
 assert.deepEqual(confirmed.slice(1,3),['192','536'],'classificação confirmada é preservada');
 assert.deepEqual(pending.slice(1,3),['','536'],'sem código da contrapartida não inventar');
 assert.equal(rows.slice(1).reduce((sum,x)=>sum+x[3].n,0),-300);
});
test('Sugestão segue visível apenas nas abas de conferência, sinalizada como não aprovada',()=>{
 const r=Excel.report(Core,company(),period);
 const conferir=get(r,'Conferencia').find(row=>String(row[4]).includes('PIX SAIDA suggested'));
 assert.equal(conferir[1],'192');assert.equal(conferir[2],'536');
 assert.match(conferir[5],/SUGERIDA/);
 const detail=get(r,'Detalhamento_Financeiro').find(row=>String(row[6]).includes('PIX SAIDA suggested'));
 assert.equal(detail[12],'192');assert.equal(detail[13],'536');assert.match(detail[14],/SUGERIDO/);
});
test('Lancamentos_Prontos não libera código sugerido sem Razão e autorização',()=>{
 const r=Excel.report(Core,company(),period);
 assert.equal(get(r,'Lancamentos_Prontos').length,1);
 assert.equal(r.counts.movements,3);
});
