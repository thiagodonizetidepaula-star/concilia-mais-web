'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Core=require('../core.js');
test('CSV com histórico vazio preserva movimento para cruzamento com DRE e sinaliza revisão',()=>{
 const rows=Core.parseCsv('Data;Histórico;Valor\n07/11/2026;;-731,19\n08/11/2026;PIX RECEBIDO;100,00');
 const res=Core.parseStatementCsv(rows,'bank','sintetico.csv');
 assert.equal(res.movements.length,2);
 assert.equal(res.movements[0].history,'');
 assert.equal(res.movements[0].cents,-73119);
 assert.equal(res.movements[0].status,'PENDENTE');
 assert.equal(res.movements[0].counterpart,'');
 assert.equal(res.reviews.length,1);
 assert.match(res.reviews[0].reason,/DRE/);
 assert.equal(res.movements[1].cents,10000);
});
test('OFX sem NAME/MEMO mantém movimento e o sinal, mas exige revisão',()=>{
 const ofx='<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261107120000<TRNAMT>-731.19<FITID>fit123</STMTTRN>';
 const res=Core.parseOfx(ofx,'bank','sintetico.ofx');
 assert.equal(res.movements.length,1);
 assert.equal(res.movements[0].history,'');
 assert.equal(res.movements[0].status,'PENDENTE');
 assert.equal(res.movements[0].cents,-73119);
 assert.equal(res.movements[0].fitid,'fit123');
 assert.equal(res.reviews.length,1);
 assert.match(res.reviews[0].reason,/DRE/);
});
test('arquivo com data inválida e histórico vazio não é importado automaticamente',()=>{
 const rows=Core.parseCsv('Data;Histórico;Valor\n32/11/2026;;-731,19\n07/11/2026;;-100,00');
 const res=Core.parseStatementCsv(rows,'bank','sintetico.csv');
 assert.equal(res.movements.length,1);
 assert.equal(res.reviews.length,2);
 assert.match(res.reviews[0].reason,/Data inválida/);
});
test('importador Excel real preserva linha sem histórico e Valor assinado após duas colunas zero',()=>{
 const vm=require('node:vm'),path=require('node:path');
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 const from=app.indexOf('function parseStatementWorkbook('),to=app.indexOf("$('#importStatement').onsubmit",from);
 assert.ok(from>=0&&to>from);
 const rows=[
  ['Data','Histórico','Entrada','Saída','Valor'],
  ['07/11/2026','','0,00','0,00','-731,19'],
  ['08/11/2026','PIX RECEBIDO','100,00','0,00','100,00'],
  ['09/11/2026','PAGAMENTO INVÁLIDO','0,00','100,00','110,00'],
  ['10/11/2026','PAGAMENTO VÁLIDO','0,00','17,50','17,50']
 ];
 const column=n=>String.fromCharCode(65+n);
 const cells={'!ref':'A1:E5'};
 rows.forEach((row,i)=>row.forEach((value,j)=>{cells[column(j)+(i+1)]={v:value};}));
 const decode_cell=ref=>({c:ref.charCodeAt(0)-65,r:Number(ref.slice(1))-1});
 const decode_range=ref=>{const [a,b]=ref.split(':');return {s:decode_cell(a),e:decode_cell(b)};};
 const encode_range=range=>column(range.s.c)+(range.s.r+1)+':'+column(range.e.c)+(range.e.r+1);
 const XLSX={read:()=>({SheetNames:['Extrato'],Sheets:{Extrato:cells}}),utils:{decode_cell,decode_range,encode_range,sheet_to_json:()=>rows}};
 const sandbox={window:{XLSX},Core,Date,Error,Math,String,Number,Array,Object,RegExp};
 const fn=vm.runInNewContext(app.slice(from,to)+';parseStatementWorkbook',sandbox);
 const result=fn(new ArrayBuffer(0),'extrato-ficticio.xlsx','itau');
 assert.equal(result.format,'EXCEL');
 assert.equal(result.movements.length,3);
 assert.deepEqual(Array.from(result.movements,x=>x.cents),[-73119,10000,-1750]);
 assert.equal(result.movements[0].history,'');
 assert.equal(result.movements[0].status,'PENDENTE');
 assert.ok(result.reviews.some(x=>/Histórico vazio/.test(x.reason)));
 assert.ok(result.reviews.some(x=>/Valor divergente/.test(x.reason)));
 assert.equal(result.movements.some(x=>x.history==='PAGAMENTO INVÁLIDO'),false);
});
