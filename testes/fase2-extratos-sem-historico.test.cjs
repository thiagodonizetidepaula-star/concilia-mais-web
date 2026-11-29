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
test('importador Excel registra pendência sem inventar o histórico bancário original',()=>{
 const app=fs.readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
 const from=app.indexOf('function parseStatementWorkbook('),to=app.indexOf("$('#importStatement').onsubmit",from);
 assert.ok(from>=0&&to>from);
 const code=app.slice(from,to);
 assert.doesNotMatch(code,/if\(!rawHist\)throw Error\('Histórico vazio'\)/);
 assert.match(code,/if\(!rawHist\)reviews\.push/);
 assert.match(code,/history:rawHist,historyFull,statementHistory:rawHist/);
});
