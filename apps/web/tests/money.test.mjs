import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/lib/finance.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { parseMoney, editMoney } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
test('valores em reais mantêm centavos exatos', () => {
  for (const [text, cents] of [['0,01', 1], ['1.234,56', 123456], ['100', 10000], ['1,2', 120], ['0', 0]]) assert.equal(parseMoney(text), cents);
  assert.equal(parseMoney(editMoney(123456)), 123456);
});
test('valores ambíguos, negativos e acima do limite são rejeitados', () => {
  for (const text of ['', '-1,00', '1.2', '1,234', '1e6', 'NaN', '1,00,00', '100000000,01', '999999999999999999999999']) assert.throws(() => parseMoney(text), text);
});

test('período aceita o limite da API e rejeita datas inválidas ou invertidas', async () => {
  const { periodError } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  assert.equal(periodError('2024-01-01','2026-01-02'),'');
  for(const [from,to] of [['2026-02-30','2026-03-01'],['2026-12-01','2026-01-01'],['1899-01-01','1900-01-01'],['2024-01-01','2026-01-03']]) assert.ok(periodError(from,to));
});
