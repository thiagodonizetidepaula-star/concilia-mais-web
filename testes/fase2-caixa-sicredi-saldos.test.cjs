'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../core.js'),Layouts=require('../pdf-layouts.js');
const pdf=lines=>({pages:1,lines:lines.map((content,i)=>({page:1,line:i+1,content})),text:lines.join('\n')});
test('Caixa: saldo anterior + movimentos = saldo final; extrato importado integralmente',()=>{
 const p=pdf([
 '11/11/2026 123456 SALDO ANTERIOR 0,00 C 1.000,00 C',
 '11/11/2026 123457 PIX ENVIADO 200,00 D 800,00 C',
 '11/11/2026 123458 PIX RECEBIDO 50,00 C 850,00 C'
 ]);
 const result=Layouts.parseCaixa(p,'caixa-ficticio.pdf','conta-caixa',Core);
 assert.equal(result.movements.length,2);
 assert.deepEqual(result.movements.map(x=>x.cents),[-20000,5000]);
 assert.equal(result.balanceCheck.status,'OK');
 assert.equal(result.balanceCheck.initial,100000);
 assert.equal(result.balanceCheck.final,85000);
});
test('Sicredi: movimentos com valor negativo explícito e saldo financeiro conciliado',()=>{
 const p=pdf([
 'SALDO ANTERIOR 1.000,00',
 '11/11/2026 PAGAMENTO PIX -200,00 800,00',
 '11/11/2026 RECEBIMENTO PIX 50,00 850,00'
 ]);
 const r=Layouts.parseSicredi(p,'sicredi-ficticio.pdf','conta-sicredi',Core);
 assert.equal(r.movements.length,2);
 assert.deepEqual(r.movements.map(x=>x.cents),[-20000,5000]);
 assert.equal(r.balanceCheck.status,'OK');
});
test('Sicredi: valores sem sinal explícito mas com colunas D/C são interpretados corretamente',()=>{
 const p=pdf([
 'SALDO ANTERIOR 1.000,00 C',
 '11/11/2026 PAGAMENTO PIX 200,00 D 800,00 C',
 '11/11/2026 RECEBIMENTO PIX 50,00 C 850,00 C'
 ]);
 const r=Layouts.parseSicredi(p,'sicredi-dc.pdf','conta-sicredi',Core);
 assert.equal(r.movements.length,2);
 assert.deepEqual(r.movements.map(x=>x.cents),[-20000,5000]);
 assert.equal(r.balanceCheck.status,'OK');
});
test('Sicredi: saldo devedor D e crédito com saldo ainda negativo',()=>{
 const p=pdf([
 'SALDO ANTERIOR 500,00 D',
 '11/11/2026 PAGAMENTO PIX 200,00 D 700,00 D',
 '12/11/2026 RECEBIMENTO PIX 400,00 C 300,00 D'
 ]);
 const r=Layouts.parseSicredi(p,'sicredi-devedor.pdf','conta-sicredi',Core);
 assert.equal(r.movements.length,2);
 assert.deepEqual(r.movements.map(x=>x.cents),[-20000,40000]);
 assert.equal(r.balanceCheck.status,'OK');
 assert.equal(r.balanceCheck.initial,-50000);
 assert.equal(r.balanceCheck.final,-30000);
});
test('Sicredi: sinal negativo contradiz sufixo C; linha deve ir para revisão',()=>{
 const p=pdf(['SALDO ANTERIOR 1.000,00 C','11/11/2026 CONFLITO -200,00 C 800,00 C']);
 const r=Layouts.parseSicredi(p,'sicredi-conflito.pdf','conta-sicredi',Core);
 assert.equal(r.movements.length,0);
 assert.equal(r.reviews.length,2); // linha contraditória e ausência de movimentos
 assert.match(r.reviews[0].reason,/incompleto/);
});
