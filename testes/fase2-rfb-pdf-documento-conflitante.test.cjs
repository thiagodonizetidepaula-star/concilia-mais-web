'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Tax=require('../tax-reconciliation.js');
const cnpj1='12.345.678/0001-99',cnpj2='98.765.432/0001-10';
function pdfReceipt(page,doc,cnpj,total=5000,kind='DARF'){
 const money=(total/100).toFixed(2).replace('.',',');
 const lines=[
  'Comprovamos que consta nos sistemas da Receita Federal registro de arrecadação de '+kind+' com os dados a seguir:',
  cnpj+' TESTE FICTICIO',
  'Período Apuração Data de Vencimento Número do Documento',
  '11/2026 12/11/2026 '+doc,
  'Código Descrição Principal Multa Juros Total',
  '1082 INSS TESTE '+money+' - - '+money,
  'Totais',
  'Banco Data de Arrecadação',
  '341 - BANCO ITAU S A 12/11/2026'
 ].map(content=>({page,content}));
 const items=[{page,x:22,y:300,str:'Totais'},...[['0,00',340],['0,00',410],['0,00',480],[money,550]].map(([str,x])=>({page,x,y:297,str}))];
 return {lines,items};
}
function parse(...documents){return Tax.parseReceipts({lines:documents.flatMap(d=>d.lines),items:documents.flatMap(d=>d.items)});}
test('página com mesmo documento e CNPJ diferente invalida todas as páginas do documento',()=>{
 const a=pdfReceipt(1,'20261112000000001',cnpj1),b=pdfReceipt(2,'20261112000000001',cnpj2),c=pdfReceipt(3,'20261112000000001',cnpj1);
 const result=parse(a,b,c);
 assert.equal(result.receipts.length,0);
 assert.ok(result.reviews.some(x=>/páginas divergentes/.test(x)));
});
test('comprovante de total conflitante bloqueia documento completo sem reaparecer',()=>{
 const a=pdfReceipt(1,'20261112000000002',cnpj1,5000),b=pdfReceipt(2,'20261112000000002',cnpj1,6000),c=pdfReceipt(3,'20261112000000002',cnpj1,5000);
 const result=parse(a,b,c);
 assert.equal(result.receipts.length,0);
 assert.ok(result.reviews.some(x=>/totais divergentes/.test(x)));
});
test('comprovante independente válido continua apto enquanto outro é bloqueado',()=>{
 const id='20261112000000003';
 const bad=pdfReceipt(1,id,cnpj1),bad2=pdfReceipt(2,id,cnpj2);
 const good=pdfReceipt(3,'20261112000000004',cnpj1,7000);
 const result=parse(bad,bad2,good);
 assert.equal(result.receipts.length,1);
 assert.equal(result.receipts[0].id,'20261112000000004');
 assert.equal(result.receipts[0].valid,true);
 assert.equal(result.receipts[0].totalCents,7000);
});
