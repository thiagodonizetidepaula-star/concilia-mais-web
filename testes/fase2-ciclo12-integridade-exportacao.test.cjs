'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../core.js');

const row = (i, history) => ({
  date: '2026-11-29',
  debit: '192',
  credit: '536',
  cents: 10000 + i,
  history
});

test('ciclo 12: 147 movimentos preservam ordem, valores e quantidade ao exportar CSV', () => {
  const rows = Array.from({ length: 147 }, (_, i) =>
    row(i, 'MOVIMENTO_' + String(i + 1).padStart(3, '0'))
  );
  const csv = Core.exportCsv(rows);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 148, 'cabeçalho mais 147 registros');
  assert.equal(lines[0], 'Data;Cód. Conta Débito;Cód. Conta Crédito;Valor;Complemento Histórico');
  let exportedCents = 0;
  for (let i = 0; i < rows.length; i++) {
    const expected = rows[i];
    const line = lines[i + 1];
    assert.equal(line, [
      '"29/11/2026"', '"192"', '"536"',
      '"' + (expected.cents / 100).toFixed(2).replace('.', ',') + '"',
      '"' + expected.history + '"'
    ].join(';'), 'registro e ordem ' + (i + 1));
    exportedCents += Number(line.split(';')[3].replace(/"/g, '').replace(',', '.')) * 100;
  }
  const sourceCents = rows.reduce((sum, item) => sum + item.cents, 0);
  assert.equal(Math.round(exportedCents), sourceCents, 'total monetário preservado');
});

test('ciclo 12: exportação não altera históricos nem registros de origem', () => {
  const original = Object.freeze([
    Object.freeze(row(0, '=SUM(1,2)\r\nCONTINUACAO; "teste"')),
    Object.freeze(row(1, 'PIX legítimo'))
  ]);
  const csv = Core.exportCsv(original);
  assert.equal(csv.split('\r\n').length, 3);
  assert.match(csv, /"'=SUM\(1,2\) CONTINUACAO; ""teste"""/);
  assert.equal(original[0].history, '=SUM(1,2)\r\nCONTINUACAO; "teste"');
  assert.equal(original[1].history, 'PIX legítimo');
});

test('ciclo 12: casos com tabulação e BOM antes de fórmula permanecem texto no CSV', () => {
  const csv = Core.exportCsv([
    row(0, '\uFEFF=1+1'),
    row(1, '\t-1+2'),
    row(2, '  @SUM(1,2)')
  ]);
  const records = csv.split('\r\n').slice(1);
  assert.equal(records.length, 3);
  for (const record of records) {
    const historyCell = record.split(';').slice(4).join(';');
    assert.ok(historyCell.startsWith('"\''), 'célula perigosa recebe prefixo inerte');
  }
});
