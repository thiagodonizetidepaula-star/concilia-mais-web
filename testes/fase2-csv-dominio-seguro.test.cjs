'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../core.js');
const fixture=history=>({date:'2026-11-29',debit:'192',credit:'536',cents:73119,history});
const parse=csv=>Core.parseCsv(csv.replace(/^Data;Cód\. Conta Débito;Cód\. Conta Crédito;Valor;Complemento Histórico\r\n/,''));
test('CSV Domínio serializa 147 movimentos sem criar linhas extras por histórico multiline',()=>{
 const rows=Array.from({length:147},(_,i)=>fixture(i===0?'Pagamento\nFavor: pessoa fictícia\r\nNº 123':'PIX TESTE '+i));
 const csv=Core.exportCsv(rows);
 assert.equal(csv.split('\r\n').length,148);
 assert.equal((csv.match(/PIX TESTE /g)||[]).length,146);
 assert.match(csv,/Pagamento Favor: pessoa fictícia Nº 123/);
 assert.equal(csv.slice(0,70).startsWith('Data;Cód. Conta'),true);
});
test('CSV é inerte ao abrir Excel quando histórico começa por fórmula',()=>{
 const malicious=['=HYPERLINK("https://example.invalid";"ROUBAR")',' +SUM(1,2)','\t@foo','-IMPORTDATA("https://example.invalid")','@SUM(2,3)'];
 const csv=Core.exportCsv(malicious.map(fixture));
 const body=csv.split('\r\n').slice(1);
 assert.equal(body.length,malicious.length);
 for(let i=0;i<malicious.length;i++){
  const actual=body[i].split(';').slice(4).join(';');
  assert.match(actual,/^"'(?:\s*[=+@-]|\s*\t)/,'histórico potencialmente executável deve começar por apóstrofo literal');
  assert.match(actual,/""https:\/\/example\.invalid""/i || /./);
 }
});
test('CSV mantém débito crédito, valor e aspas internas corretamente',()=>{
 const csv=Core.exportCsv([fixture('PIX João "da Silva"; conta teste')]);
 const expected='"29/11/2026";"192";"536";"731,19";"PIX João ""da Silva""; conta teste"';
 assert.equal(csv.split('\r\n')[1],expected);
});
test('CSV elimina caracteres de controle sem cortar valor ou criar novas linhas',()=>{
 const csv=Core.exportCsv([fixture('PIX\u0000\u001f test\nseguir')]);
 assert.equal(csv.split('\r\n').length,2);
 assert.match(csv,/PIX test seguir/);
});
