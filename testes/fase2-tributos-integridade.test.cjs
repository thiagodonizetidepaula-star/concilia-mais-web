'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Tax=require('../tax-reconciliation.js');
const cnpj='12345678000199',day='2026-11-12';
const bank='536';
function setup(type='DARF'){
 const company={cnpj,plan:['536','336','479'].map(code=>({code,analytic:true})),accounts:[{id:'itau',chartCode:bank}],taxRules:[{key:'1082',code:'336'},{key:'DAS',code:'479'}],movements:[{id:'bank-payment',date:day,cents:-5000,status:'PENDENTE',accountId:'itau',history:'RECEITA FEDERAL DARF'}],transfers:[],taxSplits:[]};
 const receipt={id:'20261112000000001',type,cnpj,paymentDate:day,apuracao:'11/2026',valid:true,declared:5000,totalCents:5000,lines:type==='DAS'?[{revenueCode:'1001',description:'Simples Nacional',cents:5000}]:[{revenueCode:'1082',description:'Contrib Previd',cents:3000},{revenueCode:'1082',description:'Outra contribuicao',cents:2000}]};
 const proposal={movementId:'bank-payment',date:day,bankCode:bank,cents:-5000,receipts:[receipt],lines:Tax.suggestedLines(company,[receipt])};
 return {company,receipt,proposal};
}
test('DARF válido: confirma parcelas e preserva comprovante e total original',()=>{
 const {company,proposal}=setup();let x=Tax.confirm(company,proposal);
 assert.equal(x.lines.length,2);assert.deepEqual(x.lines.map(l=>l.cents),[3000,2000]);
 assert.deepEqual(x.receiptIds,['20261112000000001']);assert.equal(x.cents,-5000);
 assert.throws(()=>Tax.confirm(company,proposal),/já foi separado/);
 assert.equal(company.taxSplits.length,1);
});
test('DAS válido: uma linha total, sem separar impostos',()=>{
 const {company,proposal}=setup('DAS');proposal.receipts[0].type='DAS';
 const x=Tax.confirm(company,proposal);assert.equal(x.lines.length,1);
 assert.equal(x.lines[0].revenueCode,'DAS');assert.equal(x.lines[0].cents,5000);assert.equal(x.lines[0].code,'479');
});
test('CNPJ trocado entre prévia e confirmação bloqueia qualquer gravação',()=>{
 const {company,proposal}=setup();proposal.receipts[0].cnpj='99999999000199';
 assert.throws(()=>Tax.confirm(company,proposal),/outra empresa/);
 assert.equal(company.taxSplits.length,0);
});
test('data alterada para outro dia impede vincular DARF à saída errada',()=>{
 const {company,proposal}=setup();proposal.receipts[0].paymentDate='2026-11-11';
 assert.throws(()=>Tax.confirm(company,proposal),/outra data/);
 assert.equal(company.taxSplits.length,0);
});
test('documento duplicado dentro de uma proposta deve ser rejeitado',()=>{
 const {company,proposal}=setup();proposal.receipts.push({...proposal.receipts[0]});
 assert.throws(()=>Tax.confirm(company,proposal),/duplicados/);
 assert.equal(company.taxSplits.length,0);
});
test('linha de imposto adicionada indevidamente impede gerar separação',()=>{
 const {company,proposal}=setup();proposal.lines.push({...proposal.lines[0],cents:0});
 assert.throws(()=>Tax.confirm(company,proposal),/Parcelas tributárias divergentes/);
 assert.equal(company.taxSplits.length,0);
});
test('parcelas alteradas mas com soma igual ao total também são rejeitadas',()=>{
 const {company,proposal}=setup();proposal.lines[0].cents=2500;proposal.lines[1].cents=2500;
 assert.throws(()=>Tax.confirm(company,proposal),/Parcelas tributárias divergentes/);
 assert.equal(company.taxSplits.length,0);
});
test('total declarado do recibo corrompido é rejeitado',()=>{
 const {company,proposal}=setup();proposal.receipts[0].declared=5100;
 assert.throws(()=>Tax.confirm(company,proposal),/inválido/);
});
test('recibo inválido ou sem componentes não pode confirmar',()=>{
 const {company,proposal}=setup();proposal.receipts[0].valid=false;
 assert.throws(()=>Tax.confirm(company,proposal),/inválido/);
});
test('comprovante já usado em outro pagamento não pode ser reutilizado',()=>{
 const {company,proposal}=setup();
 company.movements.push({id:'second',date:day,cents:-5000,status:'PENDENTE',accountId:'itau',history:'DARF'});
 Tax.confirm(company,proposal);
 const other={...proposal,movementId:'second'};
 assert.throws(()=>Tax.confirm(company,other),/já foi utilizado/);
 assert.equal(company.taxSplits.length,1);
});
test('sinal do banco, banco fora do plano ou classificação prévia bloqueiam',()=>{
 const {company,proposal}=setup();company.movements[0].cents=5000;
 assert.throws(()=>Tax.confirm(company,proposal),/já está classificado/);
 company.movements[0].cents=-5000;company.accounts[0].chartCode='999';
 assert.throws(()=>Tax.confirm(company,proposal),/Código bancário divergente/);
});
test('proposta vazia ou sem recibos nunca confirma',()=>{
 const {company,proposal}=setup();proposal.receipts=[];
 assert.throws(()=>Tax.confirm(company,proposal),/incompleta/);
 assert.equal(company.taxSplits.length,0);
});
