'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../core.js'),Assist=require('../assistente.js'),Excel=require('../excel-export.js');
function fixture(){
 const date='2026-11-12';
 return {id:'fake',name:'EMPRESA FICTICIA',cnpj:'00000000000000',
  plan:['536','1211','608'].map(code=>({code,analytic:true,description:'BANCO FICTICIO '+code})),
  accounts:[{id:'source',chartCode:'536',bank:'Itau'},{id:'destination',chartCode:'1211',bank:'Stone'},{id:'other',chartCode:'608',bank:'Sicredi'}],
  movements:[
   {id:'out',date,cents:-50000,accountId:'source',status:'PENDENTE',counterpart:'',history:'TRANSFERENCIA SAIDA'},
   {id:'in',date,cents:50000,accountId:'destination',status:'PENDENTE',counterpart:'',history:'TRANSFERENCIA ENTRADA'},
   {id:'in2',date,cents:50000,accountId:'other',status:'PENDENTE',counterpart:'',history:'OUTRA ENTRADA'}
  ],transfers:[],ledger:[],imports:[],taxSplits:[]};
}
function validate(c){
 const journal=Core.proposedJournal(c,'2026-11');
 assert.equal(journal.lines.length,1,'deve gerar no máximo uma transferência a partir de uma mesma saída');
 assert.equal(journal.errors.length,1,'registro repetido gera erro explícito');
 assert.match(journal.errors[0],/mais de uma transferência confirmada/);
 const check=Assist.analisar(Core,c,'2026-11');
 assert.equal(check.exportable,false,'exportação para Domínio bloqueada');
 const report=Excel.report(Core,c,'2026-11');
 assert.equal(report.sheets.find(x=>x.name==='Lancamentos_Prontos').rows.length,1,'sem lançamento pronto de transferência conflituosa');
 const excel=report.sheets.find(x=>x.name==='Conferencia').rows.slice(1);
 assert.ok(excel.filter(x=>/TRANSFERÊNCIA REPETIDA/.test(x[5])).length>=2,'duas linhas da transferência são marcadas como bloqueadas');
 const pdf=Assist.contasLinhas(Core,c,'2026-11');
 assert.ok(pdf.filter(x=>/TRANSFERÊNCIA REPETIDA/.test(x.status)).length>=2,'PDF marca ambas as linhas afetadas');
}
test('transferência idêntica duplicada é bloqueada, nunca contabilizada duas vezes',()=>{
 const c=fixture();c.movements=c.movements.slice(0,2);
 c.transfers=[{outId:'out',inId:'in',status:'CONFIRMADA'},{outId:'out',inId:'in',status:'CONFIRMADA'}];
 validate(c);
});
test('mesma saída confirmada em duas transferências diferentes também bloqueia a exportação',()=>{
 const c=fixture();c.transfers=[{outId:'out',inId:'in',status:'CONFIRMADA'},{outId:'out',inId:'in2',status:'CONFIRMADA'}];
 validate(c);
});
