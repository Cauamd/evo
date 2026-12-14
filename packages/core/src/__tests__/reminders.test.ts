import { describe, expect, it } from 'vitest';

import { DEFAULT_REMINDER_SETTINGS, checkReminderSettings, fillTemplate, parseReminderSettings, reminderSchedule } from '../reminders';

describe('lembretes', () => {
  it('agenda antes, no dia e depois', () => {
    expect(reminderSchedule('2026-12-10', DEFAULT_REMINDER_SETTINGS)).toEqual([
      { kind: 'before', day: '2026-12-08', time: '09:00' },
      { kind: 'due', day: '2026-12-10', time: '09:00' },
      { kind: 'after', day: '2026-12-13', time: '09:00' },
    ]);
    expect(reminderSchedule('2026-12-10', { ...DEFAULT_REMINDER_SETTINGS, daysBefore: 0, onDue: false })).toHaveLength(1);
    expect(reminderSchedule('2026-12-10', { ...DEFAULT_REMINDER_SETTINGS, enabled: false })).toEqual([]);
  });
  it('preenche o modelo', () => {
    const v = { cliente: 'Joana', valor: 'R$ 50,00', vencimento: '10/12/2026', link: 'https://pague.aqui/1' };
    expect(fillTemplate('Oi, {cliente}! {valor} vence {vencimento}. Pague: {link}', v)).toBe('Oi, Joana! R$ 50,00 vence 10/12/2026. Pague: https://pague.aqui/1');
  });
  it('sem link, tira a frase do link', () => {
    const v = { cliente: 'Joana', valor: 'R$ 50,00', vencimento: '10/12/2026', link: null };
    expect(fillTemplate(DEFAULT_REMINDER_SETTINGS.templates.due, v)).toBe('Oi, Joana! Hoje vence sua conta de R$ 50,00.');
    expect(fillTemplate(DEFAULT_REMINDER_SETTINGS.templates.after, v)).toBe(
      'Oi, Joana, tudo bem? A conta de R$ 50,00 venceu em 10/12/2026 e ainda não apareceu aqui. Se já pagou, desconsidere.',
    );
  });
  it('lê do banco com padrões e valida', () => {
    const s = parseReminderSettings({ days_before: 5, send_at: '25:00', templates: { due: 'curto' } });
    expect(s.daysBefore).toBe(5);
    expect(s.sendAt).toBe('09:00');
    expect(s.templates.due).toBe(DEFAULT_REMINDER_SETTINGS.templates.due);
    expect(checkReminderSettings({ ...s, daysAfter: 61 })).toBe('Avise de 0 a 60 dias depois.');
    expect(checkReminderSettings(s)).toBeNull();
  });
});
