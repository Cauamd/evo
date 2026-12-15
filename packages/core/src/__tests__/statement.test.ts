import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  guessMapping, lineHash, mapCSV, parseAmountCents, parseCSV, parseOFX, parseStatementDate, statementKind, suggestFor, type Candidate,
} from '../statement';

const fixture = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8');

describe('valores e datas', () => {
  it('valores em formato brasileiro e internacional', () => {
    expect(parseAmountCents('1.234,56')).toBe(123456);
    expect(parseAmountCents('-1234.56')).toBe(-123456);
    expect(parseAmountCents('R$ 10,00')).toBe(1000);
    expect(parseAmountCents('(50,00)')).toBe(-5000);
    expect(parseAmountCents('50,00-')).toBe(-5000);
    expect(parseAmountCents('abc')).toBeNaN();
  });
  it('datas', () => {
    expect(parseStatementDate('31/12/2026')).toBe('2026-12-31');
    expect(parseStatementDate('31-12-26')).toBe('2026-12-31');
    expect(parseStatementDate('20261231120000')).toBe('2026-12-31');
    expect(parseStatementDate('31/02/2026')).toBeNull();
  });
});

describe('arquivos de exemplo', () => {
  it('OFX', () => {
    const l = parseOFX(fixture('extrato.ofx'));
    expect(l).toHaveLength(5);
    expect(l[0]).toEqual({ date: '2026-12-02', amountCents: 18000, description: 'PIX RECEBIDO MARINA COSTA', bankId: 'EX001' });
    expect(l[4]!.amountCents).toBe(-180000);
    expect(statementKind('extrato.ofx', '')).toBe('ofx');
  });
  it('CSV com cabeçalho em português', () => {
    const t = parseCSV(fixture('extrato.csv'));
    expect(t.delimiter).toBe(';');
    const m = guessMapping(t.header);
    expect(m).toEqual({ date: 0, description: 1, amount: 2 });
    const l = mapCSV(t, { date: 0, description: 1, amount: 2 });
    expect(l).toHaveLength(6);
    expect(l[4]).toEqual({ date: '2026-12-05', amountCents: -180000, description: 'ALUGUEL LOJA' });
  });
  it('CSV com aspas e vírgula', () => {
    const t = parseCSV('date,memo,amount\n2026-12-01,"Venda, balcão",10.5\n');
    expect(mapCSV(t, { date: 0, description: 1, amount: 2 })[0]).toEqual({ date: '2026-12-01', amountCents: 1050, description: 'Venda, balcão' });
  });
  it('OFX sem lançamento explica o erro', () => {
    expect(() => parseOFX('<OFX></OFX>')).toThrow(/fatura/);
  });
});

describe('duplicidade e sugestão', () => {
  it('hash estável (com e sem id do banco)', () => {
    const a = { date: '2026-12-02', amountCents: 18000, description: 'PIX  Recebido' };
    expect(lineHash(a)).toBe(lineHash({ ...a, description: 'pix recebido' }));
    expect(lineHash({ ...a, bankId: 'X1' })).toBe(lineHash({ ...a, description: 'outro', bankId: 'X1' }));
    expect(lineHash(a)).not.toBe(lineHash({ ...a, amountCents: 18001 }));
  });
  it('sugere pelo valor, data e palavras', () => {
    const linha = { date: '2026-12-05', amountCents: -180000, description: 'ALUGUEL LOJA' };
    const cands: Candidate[] = [
      { kind: 'expense', id: 'e1', label: 'Aluguel da loja', date: '2026-12-05', amountCents: -180000 },
      { kind: 'payable', id: 'p1', label: 'Fornecedor', date: '2026-11-01', amountCents: -180000 },
      { kind: 'purchase', id: 'c1', label: 'Compra', date: '2026-12-05', amountCents: -170000 },
    ];
    const s = suggestFor(linha, cands);
    expect(s.map((x) => x.candidate.id)).toEqual(['e1']);
    expect(s[0]!.confidence).toBe(0.99);
    expect(suggestFor(linha, cands, new Set(['expense:e1']))).toEqual([]);
  });
});
