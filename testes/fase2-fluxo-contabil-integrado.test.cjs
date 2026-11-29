'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../core.js');
function make(){
 return {id:'ficticia',name:'EMPRESA FICTICIA',cnpj:'00000000000000',
 plan:['536','1211','608','192','479'].map(code=>({code,analytic:true,description:'CONTA FICTICIA '+code})),
 accounts:[{id:'itau',chartCode:'536',bank:'Itau'},{id:'stone',chartCode:'1211',bank:'Stone'},{id:'sicredi',chartCode:'608',bank:'Sicredi'}],
 movements:[],transfers:[],ledger:[],imports:[],rules:[]};
}
function m(id,accountId,date,cents,counterpart='',status='CONFIRMADO'){
 return {id,accountId,date,cents,counterpart,status,history:'LANÇAMENTO FICTÍCIO '+id};
}
test('3 bancos independentes: saída, entrada e saldo operacional não se confundem',()=>{
 const c=make();c.movements.push(m('a','itau','2026-11-05',-73119,'192'),m('b','stone','2026-11-05',30000,'192'),m('c','sicredi','2026-11-06',-4000,'479'));
 const j=Core.proposedJournal(c,'2026-11');
 assert.deepEqual(j.errors,[]);
 assert.deepEqual(j.lines.map(x=>[x.debit,x.credit,x.cents]),[['192','536',73119],['1211','192',30000],['479','608',4000]]);
 assert.equal(j.lines.reduce((s,x)=>s+x.cents,0),107119);
});
test('transferência entre bancos próprios gera lançamento ÚNICO, sem receita nem despesa duplicada',()=>{
 const c=make();
 c.movements.push(m('out','itau','2026-11-07',-50000,'','PENDENTE'),m('in','stone','2026-11-07',50000,'','PENDENTE'));
 assert.deepEqual(Core.transferSuggestions(c,'2026-11').proposals.map(x=>[x.outId,x.inId]),[['out','in']]);
 c.transfers.push({status:'CONFIRMADA',outId:'out',inId:'in'});
 const j=Core.proposedJournal(c,'2026-11');
 assert.deepEqual(j.errors,[]);
 assert.equal(j.lines.length,1);
 assert.deepEqual([j.lines[0].debit,j.lines[0].credit,j.lines[0].cents],['1211','536',50000]);
 assert.deepEqual(j.lines[0].sources,['out','in']);
});
test('pares repetidos são ambíguos: não se escolhe transferência automaticamente',()=>{
 const c=make();c.movements.push(m('out','itau','2026-11-07',-10000),m('in1','stone','2026-11-07',10000),m('in2','sicredi','2026-11-07',10000));
 const t=Core.transferSuggestions(c,'2026-11');
 assert.equal(t.proposals.length,0);assert.equal(t.ambiguous.length,1);assert.equal(t.ambiguous[0].possibleInIds.length,2);
});
test('Razão definitivo da competência concilia data, banco, débito, crédito e centavos exatos',()=>{
 const c=make();c.movements.push(m('out','itau','2026-11-07',-73119,'192'));
 const expected={id:'ledger',date:'2026-11-07',debit:'192',credit:'536',cents:73119};
 c.ledger.push({period:'2026-11',entries:[expected]});
 let r=Core.reconcile(c,'2026-11');
 assert.equal(r.checked[0].recon,'CONCILIADO');assert.equal(r.missingLedger.length,0);
 expected.credit='608';
 r=Core.reconcile(c,'2026-11');
 assert.equal(r.checked[0].recon,'NAO_ENCONTRADO_NO_RAZAO');assert.equal(r.missingLedger.length,1);
 assert.equal(Core.previewExport(c,'2026-11').rows.length,1);
});
test('Razão de mês anterior não bate saldo nem substitui Razão atual',()=>{
 const c=make();c.movements.push(m('out','itau','2026-11-07',-73119,'192'));
 c.ledger.push({period:'2026-10',entries:[{id:'old',date:'2026-11-07',debit:'192',credit:'536',cents:73119}]});
 const r=Core.reconcile(c,'2026-11');
 assert.equal(r.checked[0].recon,'NAO_ENCONTRADO_NO_RAZAO');
 assert.equal(r.missingLedger.length,0);
});
test('dois registros idênticos no Razão não são conciliados sem ambiguidade',()=>{
 const c=make();c.movements.push(m('out','itau','2026-11-07',-73119,'192'));
 c.ledger.push({period:'2026-11',entries:[{id:'one',date:'2026-11-07',debit:'192',credit:'536',cents:73119},{id:'two',date:'2026-11-07',debit:'192',credit:'536',cents:73119}]});
 const r=Core.reconcile(c,'2026-11');
 assert.equal(r.checked[0].recon,'AMBIGUO');
 assert.equal(Core.previewExport(c,'2026-11').blocked.length,1);
});
