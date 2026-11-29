'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../core.js'),Audit=require('../auditoria.js'),Assist=require('../assistente.js'),Excel=require('../excel-export.js');
const period='2026-11';
function fixture(n=147){
 const company={id:'demo',name:'EMPRESA SINTETICA',cnpj:'00000000000000',
 plan:['536','192','1211'].map(code=>({code,analytic:true,description:'CONTA '+code})),
 accounts:[{id:'itau',bank:'Itaú',chartCode:'536'},{id:'stone',bank:'Stone',chartCode:'1211'}],
 movements:[],ledger:[],imports:[],transfers:[],taxSplits:[],rules:[],financialControls:[]};
 for(let i=0;i<n;i++)company.movements.push({
  id:'mov'+i,date:'2026-11-'+String(i%28+1).padStart(2,'0'),cents:-(10000+i),
  accountId:'itau',status:'PENDENTE',counterpart:'',origin:'extrato_novembro.pdf',
  line:'p2!linha'+(i+1),history:'PIX ENVIADO ORIGINAL '+i,historyFull:'PIX ENVIADO ORIGINAL '+i+' | FAVORECIDO '+i
 });
 return company;
}
const sheet=(book,name)=>book.sheets.find(s=>s.name===name)?.rows;
test('147 linhas originais permanecem em todos os relatórios de conferência Excel',()=>{
 const c=fixture();const r=Excel.report(Core,c,period);
 assert.equal(r.counts.movements,147);
 for(const name of ['Extrato_Classificado','Conferencia','Detalhamento_Financeiro','Concilia_Identificadores']){
  assert.equal(sheet(r,name)?.length,148,'Excel precisa preservar 147 linhas em '+name);
 }
 assert.equal(sheet(r,'Lancamentos_Prontos').length,1,'nenhuma linha sem Razão pode ser liberada');
 const originalHistories=sheet(r,'Extrato_Classificado').slice(1).map(row=>row[4]);
 assert.equal(new Set(originalHistories).size,147,'nenhum histórico pode sumir ou duplicar');
 assert.ok(originalHistories.includes('PIX ENVIADO ORIGINAL 146 | FAVORECIDO 146'));
});
test('PDF mantém todos os 147 registros, não apenas a primeira página nem sugestão DRE no lugar do original',()=>{
 const c=fixture();
 c.movements[0].financialMatch='SUGERIDA';
 c.movements[0].financialDescription='CATEGORIA DRE FICTICIA';
 const rows=Assist.contasLinhas(Core,c,period);
 assert.equal(rows.length,147);
 assert.match(rows[0].history,/PIX ENVIADO ORIGINAL 0/);
 assert.match(rows[0].detail,/Sugestão DRE/);
 assert.doesNotMatch(rows[0].history,/CATEGORIA DRE/);
 const html=Assist.relatorioHtml(Core,c,period);
 const table=html.split('<tbody>')[1]?.split('</tbody>')[0]||'';
 assert.equal((table.match(/<tr class=/g)||[]).length,147);
 assert.ok(html.includes('PIX ENVIADO ORIGINAL 146'));
 assert.ok(html.includes('CATEGORIA DRE FICTICIA'));
});
test('relatório identifica Pix, data, valor, banco, nome completo e arquivo/linha sem Razão correspondente',()=>{
 const c=fixture(1);
 c.movements[0]={...c.movements[0],date:'2026-11-21',cents:-73119,
  history:'PIX ENVIADO',historyFull:'PIX ENVIADO MARIA CLARA BOTÁCIO 21/11/2026',party:'MARIA CLARA BOTÁCIO',
  partyDocument:'00000000000',origin:'itau_novembro.pdf',line:'p3:linha42'};
 c.ledger.push({period,accountCode:'536',file:'razao_novembro.pdf',entries:[]});
 const a=Audit.audit(Core,c,period);
 const missing=a.events.find(x=>x.type==='EXTRATO_SEM_RAZAO');
 assert.ok(missing,'Pix sem Razão precisa gerar divergência específica');
 assert.equal(missing.cents,-73119);assert.equal(missing.date,'2026-11-21');assert.equal(missing.bank,'Itaú');
 assert.match(missing.history,/MARIA CLARA BOTÁCIO/);
 assert.match(missing.document,/itau_novembro.pdf/);assert.match(missing.document,/p3:linha42/);
 const row=Audit.excelRows(Core,c,period).find(x=>x[1]==='EXTRATO SEM RAZAO');
 assert.ok(row);assert.match(row[8],/MARIA CLARA/);assert.match(row[11],/linha42/);
});
test('DARF separado conserva todos os movimentos originais, sem duplicar valor total na saída classificada',()=>{
 const c=fixture(147),m=c.movements[0];
 m.cents=-10000;
 c.taxSplits.push({id:'tax-mov0',period,movementId:m.id,bankCode:'536',status:'CONFIRMADA',
 receiptIds:['rec123'],receiptTypes:['DARF'],lines:[
  {receiptId:'rec123',description:'IRRF',revenueCode:'0561',code:'192',cents:6000},
  {receiptId:'rec123',description:'INSS',revenueCode:'1082',code:'192',cents:4000}
 ]});
 const r=Excel.report(Core,c,period);
 assert.equal(r.counts.movements,147);
 assert.equal(sheet(r,'Detalhamento_Financeiro').length,148);
 assert.equal(sheet(r,'Extrato_Classificado').length,149); // uma saída substituída por duas linhas
 assert.equal(sheet(r,'Tributos_Conferencia').length,3);
 assert.equal(sheet(r,'Resumo_Tributos').length,2);
 const taxRows=sheet(r,'Extrato_Classificado').slice(1,3);
 assert.deepEqual(taxRows.map(x=>x[3].n),[-60,-40]);
 assert.equal(taxRows.reduce((s,x)=>s+x[3].n,0),-100);
 assert.equal(sheet(r,'Conferencia').length,149);
});
