import { describe, expect, it } from 'vitest';
import {
  buildPurchasePayload,
  checkPurchase,
  purchaseTotal,
  restockSuggestion,
  supplierRow,
  supplierSchema,
  weightedAverageCost,
} from '../purchases';

describe('compras', () => {
  it('custo médio ponderado entre saldo e entrada', () => {
    expect(weightedAverageCost(10, 1000, 10, 1600)).toBe(1300);
    expect(weightedAverageCost(0, 1000, 5, 1600)).toBe(1600);
    expect(weightedAverageCost(-3, 1000, 5, 1600)).toBe(1600); // saldo negativo conta como zero
    expect(weightedAverageCost(3, 999, 1, 1000)).toBe(999); // arredonda
  });

  it('o que repor: 2 × mínimo − saldo', () => {
    expect(restockSuggestion(4, 1, 'un')).toBe(7);
    expect(restockSuggestion(4, 4, 'un')).toBe(0);
    expect(restockSuggestion(0, -2, 'un')).toBe(0);
    expect(restockSuggestion(2.5, 0.4, 'kg')).toBe(4.6);
    expect(restockSuggestion(3, 0.5, 'un')).toBe(6); // 5,5 vira 6 em unidade inteira
  });

  it('total e conferência da compra', () => {
    const lines = [
      { productId: 'p1', description: '', quantity: 3, unitCostCents: 1250 },
      { productId: null, description: 'Frete', quantity: 1, unitCostCents: 1500 },
    ];
    expect(purchaseTotal(lines)).toBe(5250);
    expect(
      checkPurchase({
        supplierId: 's',
        lines,
        purchasedAt: '2026-12-07',
        dueDate: '2026-12-07',
        payment: 'Pix',
        installments: null,
      }),
    ).toEqual({});
    const ruim = checkPurchase({
      supplierId: '',
      lines: [],
      purchasedAt: '2026-12-07',
      dueDate: '2026-12-01',
      payment: ' ',
      installments: 0,
    });
    expect(Object.keys(ruim).sort()).toEqual([
      'due',
      'installments',
      'lines',
      'payment',
      'supplier',
    ]);
  });

  it('payload só leva linhas preenchidas', () => {
    const p = buildPurchasePayload({
      id: 'x',
      supplierId: 's',
      purchasedAt: '2026-12-07',
      dueDate: null,
      payment: ' Pix ',
      installments: null,
      paid: true,
      receive: true,
      updateCost: true,
      lines: [
        { productId: 'p1', description: '', quantity: 2, unitCostCents: 100 },
        { productId: null, description: '  ', quantity: 1, unitCostCents: 100 },
      ],
    });
    expect(p.items).toEqual([
      { product_id: 'p1', description: null, quantity: 2, unit_cost_cents: 100 },
    ]);
    expect(p.payment_method).toBe('Pix');
  });

  it('fornecedor: telefone e link', () => {
    expect(
      supplierSchema.safeParse({ name: 'Atacado', phone: '123', link: '', notes: '' }).success,
    ).toBe(false);
    expect(
      supplierSchema.safeParse({ name: 'Atacado', phone: '', link: 'loja.com', notes: '' }).success,
    ).toBe(false);
    expect(
      supplierRow({ name: ' Atacado ', phone: '(14) 99112-1573', link: '', notes: '' }),
    ).toEqual({
      name: 'Atacado',
      phone: '14991121573',
      link: null,
      notes: null,
    });
  });
});
