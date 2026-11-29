'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../core.js');
const csv=(head,...rows)=>Core.parseStatementCsv(Core.parseCsv([head,...rows].join('\n')),'banco-ficticio','EXTRATO-CSV-FICTICIO');
const h='Data;Histórico;Entrada;Saída;Valor';
test('Saída aceita Entrada zero e Valor positivo, mantendo sinal bancário negativo',()=>{
 const res=csv(h,'05/11/2026;PIX PAGAMENTO;0,00;100,00;100,00');
 assert.equal(res.movements.length,1);assert.equal(res.movements[0].cents,-10000);assert.equal(res.reviews.length,0);
});
test('Entrada aceita Saída zerada e Valor não assinado',()=>{
 const res=csv(h,'05/11/2026;PIX RECEBIDO;150,75;0,00;150,75');
 assert.equal(res.movements[0].cents,15075);assert.equal(res.reviews.length,0);
});
test('Saída sem Valor e com Entrada zero tem sinal negativo',()=>{
 const res=csv('Data;Histórico;Entrada;Saída','05/11/2026;PAGAMENTO;0,00;80,15');
 assert.equal(res.movements[0].cents,-8015);
});
test('Saída com traço no campo Entrada não perde lançamento',()=>{
 const res=csv('Data;Histórico;Entrada;Saída','05/11/2026;BOLETO;-;80,15');
 assert.equal(res.movements[0].cents,-8015);
});
test('Valor negativo com Saída positiva permanece negativo',()=>{
 const res=csv(h,'05/11/2026;BOLETO;0,00;13,77;-13,77');
 assert.equal(res.movements[0].cents,-1377);
});
test('Entrada e Saída simultâneas vão para revisão sem importar errado',()=>{
 const res=csv(h,'05/11/2026;ANOMALIA;25,00;35,00;25,00');
 assert.equal(res.movements.length,0);assert.equal(res.reviews.length,1);assert.match(res.reviews[0].reason,/simultâneas/);
});
test('Valor divergente da coluna Saída vai para revisão',()=>{
 const res=csv(h,'05/11/2026;VALOR ERRADO;0;100,00;110,00');
 assert.equal(res.movements.length,0);assert.match(res.reviews[0].reason,/divergente/);
});
test('Entrada negativa em coluna direcional é revisão, sem inverter natureza',()=>{
 const res=csv(h,'05/11/2026;ANOMALIA;-100,00;0,00;-100,00');
 assert.equal(res.movements.length,0);assert.match(res.reviews[0].reason,/negativa/);
});
test('Colunas zeradas e Valor assinado mantém informação do Valor',()=>{
 const res=csv(h,'05/11/2026;VALOR BRUTO;0;0;-43,21');
 assert.equal(res.movements[0].cents,-4321);
});
test('Movimentação sem Valor nem Entrada/Saída deve ir para revisão',()=>{
 const res=csv('Data;Histórico;Entrada;Saída','05/11/2026;SEM VALOR;0;0');
 assert.equal(res.movements.length,0);assert.match(res.reviews[0].reason,/zero/i);
});
test('Processamento em lote não interrompe demais linhas após uma falha',()=>{
 const res=csv(h,
 '05/11/2026;PAGAMENTO A;0,00;100,00;100,00',
 '05/11/2026;ANOMALIA;99,00;80,00;99,00',
 '06/11/2026;RECEBIMENTO B;200,50;0,00;200,50');
 assert.equal(res.movements.length,2);assert.equal(res.reviews.length,1);
 assert.deepEqual(res.movements.map(x=>x.cents),[-10000,20050]);
 assert.deepEqual(res.movements.map(x=>x.line),[2,4]);
});
test('Escrituração mantém banco no crédito para saídas e no débito para entradas',()=>{
 const company={plan:[{code:'536',analytic:true},{code:'192',analytic:true}],accounts:[{id:'bank',chartCode:'536',bank:'Itaú'}],transfers:[],ledger:[],movements:[
  {id:'out',date:'2026-11-05',cents:-73119,status:'CONFIRMADO',accountId:'bank',counterpart:'192',history:'PIX ENVIADO'},
  {id:'in',date:'2026-11-06',cents:73119,status:'CONFIRMADO',accountId:'bank',counterpart:'192',history:'PIX RECEBIDO'}
 ]};
 const j=Core.proposedJournal(company,'2026-11');
 assert.deepEqual(j.errors,[]);
 assert.deepEqual(j.lines.map(x=>[x.debit,x.credit,x.cents]),[['192','536',73119],['536','192',73119]]);
});

test('Saída com valor negativo informado pelo banco deve preservar lançamento válido',()=>{
 const res=csv(h,'05/11/2026;PAGAMENTO ASSINADO;0,00;-122,51;-122,51');
 assert.equal(res.movements.length,1);assert.equal(res.movements[0].cents,-12251);
 assert.equal(res.reviews.length,0);
});
test('Saída negativa com entrada positiva continua ambígua e vai para revisão',()=>{
 const res=csv(h,'05/11/2026;CONFLITO;1,00;-122,51;-122,51');
 assert.equal(res.movements.length,0);assert.match(res.reviews[0].reason,/simultâneas/);
});
