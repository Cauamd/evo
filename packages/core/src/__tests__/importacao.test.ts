import { describe, expect, it } from 'vitest';
import {
  decodeCsvBytes,
  importTemplate,
  mapHeader,
  parseDateBR,
  parseQuantity,
  planImport,
  toCsv,
} from '../importacao';

describe('importação por planilha', () => {
  it('reconhece cabeçalho com acento, maiúscula e apelido', () => {
    const r = mapHeader('products', ['Nome', 'Preço de venda', 'Estoque Inicial', 'Cor']);
    expect(r.map).toEqual({ name: 0, price: 1, stock: 2 });
    expect(r.ignored).toEqual(['Cor']);
    expect(r.missing).toEqual([]);
  });

  it('avisa quando falta a coluna nome', () => {
    expect(planImport('customers', [['telefone'], ['14991121573']]).missing).toEqual(['nome']);
  });

  it('converte números e datas brasileiros', () => {
    expect(parseQuantity('1.234,5')).toBe(1234.5);
    expect(parseQuantity('12.5')).toBe(12.5);
    expect(parseQuantity('')).toBeNull();
    expect(parseDateBR('21/05/1990')).toBe('1990-05-21');
    expect(parseDateBR('31/02/1990')).toBeNull();
    expect(parseDateBR('')).toBe('');
  });

  it('produtos: linha boa vira centavos; ruim traz o motivo e a linha do Excel', () => {
    const plano = planImport('products', [
      ['nome', 'tipo', 'preco', 'custo', 'estoque', 'unidade'],
      ['Camiseta', 'produto', 'R$ 59,90', '25', '10', 'un'],
      [],
      ['Arte', 'serviço', '80', '', '5', ''],
      ['Caneca', 'produto', 'abc', '', '', ''],
      ['Tinta', 'insumo', '', '12,50', '2,5', 'litro'],
    ]);
    expect(plano.rows).toHaveLength(4);
    expect(plano.rows[0]).toMatchObject({
      line: 2,
      ok: true,
      row: { price_cents: 5990, cost_cents: 2500, initial_stock: 10, kind: 'product' },
    });
    expect(plano.rows[1]).toMatchObject({
      line: 4,
      ok: true,
      row: { kind: 'service', track_stock: false, initial_stock: 0 },
    });
    expect(plano.rows[2]!.ok).toBe(false);
    expect(plano.rows[2]!.errors[0]).toContain('preço');
    expect(plano.rows[3]).toMatchObject({
      ok: true,
      row: { kind: 'supply', unit: 'l', initial_stock: 2.5, price_cents: 0 },
    });
  });

  it('aceita preço com ponto decimal (CSV exportado) e milhar com ponto', () => {
    const plano = planImport('products', [
      ['nome', 'preco', 'custo'],
      ['Caneca', '59.90', '1.234,50'],
      ['Boné', '1.234', ''],
    ]);
    expect(plano.rows[0]!.row).toMatchObject({ price_cents: 5990, cost_cents: 123450 });
    expect(plano.rows[1]!.row).toMatchObject({ price_cents: 123400 });
  });

  it('produto que não é insumo precisa de preço', () => {
    const plano = planImport('products', [
      ['nome', 'preco'],
      ['Boné', ''],
    ]);
    expect(plano.rows[0]!.ok).toBe(false);
  });

  it('clientes: normaliza telefone, documento e endereço', () => {
    const plano = planImport('customers', [
      ['Nome', 'WhatsApp', 'CPF', 'Cidade', 'UF', 'Nascimento'],
      ['Ana Lima', '(14) 99112-1573', '529.982.247-25', 'Marília', 'sp', '21/05/1990'],
      ['Bia', '123', '', '', '', ''],
    ]);
    expect(plano.rows[0]).toMatchObject({
      ok: true,
      row: {
        name: 'Ana Lima',
        phone: '14991121573',
        document: '52998224725',
        address: { city: 'Marília', state: 'SP' },
        birthday: '1990-05-21',
      },
    });
    expect(plano.rows[1]!.ok).toBe(false);
  });

  it('modelo de planilha sai em CSV com ponto e vírgula', () => {
    const csv = toCsv(importTemplate('products'));
    expect(csv.split('\r\n')[0]).toBe(
      'nome;tipo;categoria;unidade;preco;custo;estoque;estoque minimo;codigo',
    );
    expect(toCsv([['a;b', 'c"d']])).toBe('"a;b";"c""d"');
  });
});

describe('leitura de bytes do CSV', () => {
  const utf8 = (t: string) => new TextEncoder().encode(t);
  it('UTF-8 com acentos e com BOM do Excel', () => {
    expect(decodeCsvBytes(utf8('nome;preço\nCafé;5,90'))).toBe('nome;preço\nCafé;5,90');
    expect(decodeCsvBytes(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8('nome;cidade\nAna;Marília')]))).toBe('nome;cidade\nAna;Marília');
  });
  it('Windows-1252 (CSV salvo no Excel em português) também sai certo', () => {
    // "Marília" e "ação" em Windows-1252: í = 0xED, ç = 0xE7, ã = 0xE3
    const bytes = new Uint8Array([0x4d, 0x61, 0x72, 0xed, 0x6c, 0x69, 0x61, 0x3b, 0x61, 0xe7, 0xe3, 0x6f, 0x3b, 0x93, 0x78, 0x94]);
    expect(decodeCsvBytes(bytes)).toBe('Marília;ação;“x”');
  });
  it('arquivo vazio e sequência UTF-8 cortada no fim', () => {
    expect(decodeCsvBytes(new Uint8Array([]))).toBe('');
    expect(decodeCsvBytes(new Uint8Array([0x61, 0xc3]))).toBe('a\u00c3');
  });
});
