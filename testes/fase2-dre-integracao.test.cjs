'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../core.js');
function harness(){
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 const start=app.indexOf('function financialDate(v){'),end=app.indexOf('function suggestFromHistoricalLedger(c,ym){',start);
 assert.ok(start>=0&&end>start);
 const rows=[
  {C:'Data',D:'Contas',E:'Descrição',G:'A receber',H:'A pagar',I:'',J:'',K:'Orig/Dest',__rowNum__:0},
  {C:'07/11/2026',D:'FORNECEDOR',E:'COMPRA MATERIAL',G:'0,00',H:'100,00',I:'',J:'',K:'Itaú',__rowNum__:1},
  {C:'08/11/2026',D:'CLIENTES',E:'PIX RECEBIDO',G:'175,50',H:'0,00',I:'',J:'',K:'Stone',__rowNum__:2}
 ];
 const sheet={C1:{v:'Data'},E1:{v:'Descrição'},K1:{v:'Orig/Dest'},C2:{v:'07/11/2026'},E2:{v:'COMPRA MATERIAL'},K2:{v:'Itaú'},C3:{v:'08/11/2026'},E3:{v:'PIX RECEBIDO'},K3:{v:'Stone'}};
 const XLSX={utils:{sheet_to_json:()=>rows}};
 const code=app.slice(start,end)+';({financialRows,financialMatches,composeFinancialDescription})';
 const exports=vm.runInNewContext(code,{Core,window:{XLSX},applyLearningPeriod:()=>0,Date,Math,Number,String,Set,Map,Array,Object,RegExp});
 const parsed=exports.financialRows({Sheets:{'Livro Diário FC':sheet},SheetNames:['Livro Diário FC']});
 return {exports,parsed};
}
function company(rows){
 return {id:'demo',name:'EMPRESA FICTICIA',cnpj:'00000000000000',
   plan:[{code:'536',analytic:true,description:'BANCO ITAU'},{code:'1211',analytic:true,description:'BANCO STONE'},{code:'192',analytic:true,description:'FORNECEDOR'},{code:'193',analytic:true,description:'CLIENTES'}],
   accounts:[{id:'itau',bank:'Itaú',chartCode:'536'},{id:'stone',bank:'Stone',chartCode:'1211'}],
   movements:[{id:'m1',date:'2026-11-07',cents:-10000,history:'',accountId:'itau',status:'PENDENTE',counterpart:''},{id:'m2',date:'2026-11-08',cents:17550,history:'PIX RECEBIDO',accountId:'stone',status:'PENDENTE',counterpart:''}],
   transfers:[],financialControls:[{id:'control',period:'2026-11',name:'dre-ficticia.xlsx',rows}],learnedCodes:[]};
}
test('DRE lê colunas C data, D contas, E complemento, G recebimento, H pagamento, K banco',()=>{
 const {parsed}=harness();
 assert.equal(parsed.length,2);
 assert.deepEqual(Array.from(parsed,r=>r.cents),[-10000,17550]);
 assert.deepEqual(Array.from(parsed,r=>r.bank),['itau','stone']);
 assert.deepEqual(Array.from(parsed,r=>r.category),['FORNECEDOR','CLIENTES']);
});
test('histórico bancário vazio recebe sugestão da DRE sem ser confirmado automaticamente',()=>{
 const {exports,parsed}=harness();const c=company(parsed);
 const result=exports.financialMatches(c,'2026-11');
 assert.equal(result.matched,2);
 assert.equal(result.ambiguous,0);
 assert.equal(c.movements[0].financialMatch,'SUGERIDA');
 assert.match(c.movements[0].financialDescription,/FORNECEDOR/);
 assert.match(c.movements[0].financialDescription,/COMPRA MATERIAL/);
 assert.equal(c.movements[0].suggested,'192');
 assert.equal(c.movements[0].counterpart,'');
 assert.equal(c.movements[0].status,'PENDENTE');
});
test('duas descrições com mesmos banco, data e valor não atribuem histórico individual fictício',()=>{
 const {exports,parsed}=harness();
 const alt={...parsed[0],id:'outro',category:'OUTRA CATEGORIA',description:'OUTRA COMPRA'};
 const c=company([parsed[0],alt]);const result=exports.financialMatches(c,'2026-11');
 assert.equal(result.ambiguous,1);
 assert.equal(c.movements[0].financialMatch,'AMBIGUA');
 assert.equal(c.movements[0].financialDescription,undefined);
 assert.equal(c.movements[0].suggested,undefined);
});
test('histórico DRE não vira automaticamente código de outro banco ou da empresa errada',()=>{
 const {exports,parsed}=harness();const c=company(parsed);
 c.accounts[0].chartCode='9999'; // código não presente no plano analítico
 const result=exports.financialMatches(c,'2026-11');
 assert.equal(c.movements[0].status,'PENDENTE');
 assert.equal(c.movements[0].counterpart,'');
 assert.equal(c.movements[0].suggested,undefined);
});
