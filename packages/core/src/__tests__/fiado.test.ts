import { describe, expect, it } from 'vitest';
import {
  checkReceive,
  daysOverdue,
  dueText,
  isReceiptToken,
  receiptUrl,
  receivableState,
  remainingCents,
  totalRemaining,
} from '../receivables';

describe('fiado', () => {
  it('dias de atraso e situação', () => {
    expect(daysOverdue('2026-12-05', '2026-12-08')).toBe(3);
    expect(daysOverdue('2026-12-08', '2026-12-08')).toBe(0);
    expect(daysOverdue('2026-12-10', '2026-12-08')).toBe(-2);
    expect(receivableState('2026-12-05', '2026-12-08')).toBe('overdue');
    expect(receivableState('2026-12-08', '2026-12-08')).toBe('due_today');
    expect(receivableState('2026-12-09', '2026-12-08')).toBe('upcoming');
    expect(daysOverdue('2026-11-30', '2026-12-01')).toBe(1); // vira o mês
  });

  it('texto do vencimento', () => {
    expect(dueText('2026-12-08', '2026-12-08')).toBe('Vence hoje');
    expect(dueText('2026-12-07', '2026-12-08')).toBe('Atrasado há 1 dia');
    expect(dueText('2026-12-05', '2026-12-08')).toBe('Atrasado há 3 dias');
    expect(dueText('2026-12-09', '2026-12-08')).toBe('Vence em 1 dia');
    expect(dueText('2026-12-20', '2026-12-08')).toBe('Vence em 12 dias');
  });

  it('o que falta receber', () => {
    expect(remainingCents({ amountCents: 7000, receivedCents: 2500 })).toBe(4500);
    expect(remainingCents({ amountCents: 7000, receivedCents: 9000 })).toBe(0);
    expect(totalRemaining([{ amountCents: 7000, receivedCents: 2500 }, { amountCents: 1000, receivedCents: 0 }])).toBe(5500);
  });

  it('confere o recebimento', () => {
    expect(checkReceive(2500, 4500)).toBeNull();
    expect(checkReceive(4500, 4500)).toBeNull();
    expect(checkReceive(0, 4500)).toMatch(/maior que zero/);
    expect(checkReceive(4501, 4500)).toMatch(/passa/);
    expect(checkReceive(10.5, 4500)).toMatch(/maior que zero/);
  });

  it('link do comprovante', () => {
    const t = 'a'.repeat(64);
    expect(receiptUrl('https://evo.app/', t)).toBe(`https://evo.app/r/${t}`);
    expect(isReceiptToken(t)).toBe(true);
    expect(isReceiptToken('abc')).toBe(false);
    expect(isReceiptToken('G'.repeat(64))).toBe(false);
  });
});
