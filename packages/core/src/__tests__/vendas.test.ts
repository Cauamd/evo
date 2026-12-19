import { describe, expect, it } from 'vitest';

import {
  buildSalePayload,
  changeFor,
  paidWithMethodCents,
  checkSale,
  customerIndicators,
  customerRow,
  emptyCustomer,
  formatDate,
  formatDocument,
  formatQuantity,
  quantityUnitError,
  lineTotal,
  movementLabel,
  productSchema,
  profitOf,
  remainingToPay,
  saleTotals,
  stockStatus,
  whatsappLink,
} from '..';

describe('totais da venda', () => {
  it('linha = qtd × preço − desconto + acréscimo', () => {
    expect(
      lineTotal({ quantity: 2, unitPriceCents: 5990, discountCents: 500, surchargeCents: 100 }),
    ).toBe(11580);
  });
  it('arredonda quantidade fracionada como o banco', () => {
    expect(lineTotal({ quantity: 0.333, unitPriceCents: 1000 })).toBe(333);
  });
  it('total = subtotal − desconto + acréscimo', () => {
    const t = saleTotals(
      [
        { quantity: 2, unitPriceCents: 5990 },
        { quantity: 1, unitPriceCents: 2000, discountCents: 200 },
      ],
      500,
      0,
    );
    expect(t).toEqual({ subtotalCents: 13780, totalCents: 13280 });
  });
});

describe('pagamentos e troco', () => {
  it('quanto falta', () => expect(remainingToPay(1000, [{ amountCents: 400 }])).toBe(600));
  it('troco do dinheiro', () => {
    expect(changeFor(5000, 3280)).toBe(1720);
    expect(changeFor(null, 3280)).toBe(0);
  });
  it('venda certa não tem problema', () => {
    expect(
      checkSale({
        lines: [{ quantity: 1, unitPriceCents: 1000 }],
        payments: [{ method: 'pix', amountCents: 1000 }],
      }),
    ).toEqual([]);
  });
  it('acusa pagamento que não fecha, fiado sem cliente e dinheiro curto', () => {
    const kinds = checkSale({
      lines: [{ quantity: 1, unitPriceCents: 1000 }],
      payments: [
        { method: 'cash', amountCents: 500, receivedCents: 100 },
        { method: 'store_credit', amountCents: 400 },
      ],
    }).map((p) => p.kind);
    expect(kinds).toEqual([
      'payments_mismatch',
      'cash_short',
      'credit_needs_due_date',
      'credit_needs_customer',
    ]);
  });
  it('acusa desconto maior que o item', () => {
    expect(
      checkSale({
        lines: [{ quantity: 1, unitPriceCents: 100, discountCents: 200 }],
        payments: [],
      }).map((p) => p.kind),
    ).toContain('discount_too_big');
  });
  it('monta o corpo da RPC sem troco fora do dinheiro', () => {
    const p = buildSalePayload({
      id: 'x',
      lines: [{ productId: 'p', quantity: 1, unitPriceCents: 1000 }],
      payments: [{ method: 'pix', amountCents: 1000, receivedCents: 2000 }],
    });
    expect(p.payments[0]).toEqual({
      method: 'pix',
      amount_cents: 1000,
      received_cents: null,
      due_date: null,
    });
    expect(p.customer_id).toBeNull();
  });
});

describe('lucro e indicadores', () => {
  it('margem sobre o preço (P1)', () => {
    expect(profitOf(800, 500)).toEqual({ profitCents: 300, percent: 37.5 });
    expect(Math.round(profitOf(4590, 1905).percent)).toBe(58);
  });
  it('prejuízo dá margem negativa', () => expect(profitOf(1000, 1200).percent).toBe(-20));
  it('sem custo ou sem preço, 0%', () => {
    expect(profitOf(800, 0).percent).toBe(0);
    expect(profitOf(0, 500).percent).toBe(0);
  });
  it('indicadores ignoram canceladas', () => {
    expect(
      customerIndicators([
        { totalCents: 1000, soldAt: '2026-12-01T10:00:00Z', status: 'confirmed' },
        { totalCents: 3000, soldAt: '2026-12-05T10:00:00Z', status: 'confirmed' },
        { totalCents: 9000, soldAt: '2026-12-06T10:00:00Z', status: 'canceled' },
      ]),
    ).toEqual({
      purchases: 2,
      totalCents: 4000,
      avgTicketCents: 2000,
      lastPurchaseAt: '2026-12-05T10:00:00Z',
    });
  });
});

describe('estoque', () => {
  it('status pelo mínimo', () => {
    expect(stockStatus(0, 3)).toBe('out');
    expect(stockStatus(3, 3)).toBe('low');
    expect(stockStatus(4, 3)).toBe('ok');
  });
  it('quantidade com unidade', () => {
    expect(formatQuantity(2.5, 'kg')).toBe('2,5 kg');
    expect(formatQuantity(3, 'un')).toBe('3 un.');
    // Saldo antigo fracionado em un. não é arredondado.
    expect(formatQuantity(8.5, 'un')).toBe('8,5 un.');
    expect(quantityUnitError(1.5, 'un')).not.toBeNull();
    expect(quantityUnitError(2, 'un')).toBeNull();
    expect(quantityUnitError(1.5, 'kg')).toBeNull();
  });
  it('nome do movimento', () => expect(movementLabel('adjustment', 'loss')).toBe('Ajuste: perda'));
  it('produto: serviço sem preço é recusado; insumo pode ter preço zero', () => {
    const base = {
      kind: 'service' as const,
      name: 'Corte',
      sku: '',
      categoryName: '',
      unit: 'un' as const,
      priceCents: 0,
      costCents: 0,
      minStock: 0,
      initialStock: 0,
      trackStock: false,
      description: '',
    };
    expect(productSchema.safeParse(base).success).toBe(false);
    expect(productSchema.safeParse({ ...base, kind: 'supply' }).success).toBe(true);
    expect(productSchema.safeParse({ ...base, kind: 'supply', initialStock: 1.5 }).success).toBe(
      false,
    );
  });
});

describe('clientes', () => {
  it('WhatsApp com DDI', () => {
    expect(whatsappLink('(14) 99999-8888')).toBe('https://wa.me/5514999998888');
    expect(whatsappLink('123')).toBeNull();
  });
  it('linha só com números', () => {
    const r = customerRow({
      ...emptyCustomer,
      name: ' Ana ',
      phone: '(14) 99999-8888',
      document: '529.982.247-25',
      cep: '17500-000',
      city: 'Marília',
    });
    expect(r).toMatchObject({
      name: 'Ana',
      phone: '14999998888',
      document: '52998224725',
      address: { cep: '17500000', city: 'Marília' },
    });
  });
  it('formata documento', () =>
    expect(formatDocument('11222333000181')).toBe('11.222.333/0001-81'));
});

describe('datas', () => {
  it('data pura e no fuso de SP', () => {
    expect(formatDate('2026-12-07')).toBe('07/12/2026');
    expect(formatDate('2026-12-07T02:00:00Z')).toBe('06/12/2026');
  });
});

describe('limites de digitação do produto', () => {
  const base = {
    kind: 'product' as const, name: 'Caneca', sku: '', categoryName: '', unit: 'un' as const,
    priceCents: 1000, costCents: 500, minStock: 1, initialStock: 1, trackStock: true, description: '',
  };
  it('valores gigantes viram mensagem no campo, não erro do servidor', () => {
    const r = productSchema.safeParse({ ...base, minStock: 999_999_999_999_999, priceCents: 99_999_999_999_999 });
    expect(r.success).toBe(false);
    if (!r.success) {
      const por = Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
      expect(por.minStock).toBe('No máximo 9.999.999');
      expect(por.priceCents).toBe('No máximo R$ 99.999.999,99');
    }
  });
  it('o limite em si é aceito', () => {
    expect(productSchema.safeParse({ ...base, minStock: 9_999_999, initialStock: 9_999_999, priceCents: 9_999_999_999 }).success).toBe(true);
  });
});

describe('filtro de vendas por forma de pagamento', () => {
  const dividida = { totalCents: 10000, payments: [{ method: 'pix', amountCents: 4000 }, { method: 'cash', amountCents: 6000 }] };
  it('soma só a parte paga na forma escolhida', () => {
    expect(paidWithMethodCents(dividida, 'pix')).toBe(4000);
    expect(paidWithMethodCents(dividida, 'cash')).toBe(6000);
    expect(paidWithMethodCents(dividida, 'store_credit')).toBe(0);
  });
  it('sem filtro vale o total da venda', () => {
    expect(paidWithMethodCents(dividida, 'todas')).toBe(10000);
  });
  it('venda no fiado entra pelo valor do fiado', () => {
    expect(paidWithMethodCents({ totalCents: 5000, payments: [{ method: 'store_credit', amountCents: 5000 }] }, 'store_credit')).toBe(5000);
  });
});
