import { describe, expect, it } from 'vitest';
import { addBusinessHours, businessMinutesLeft, supportDueText, isBusinessHour, supportAttachmentPath, supportResponseHours, ticketProblem, trainingDayProblem } from '../index';

const sp = (s: string) => new Date(`${s}-03:00`);

describe('horas úteis (São Paulo)', () => {
  it('sexta 17h + 2h úteis = segunda 10h', () => {
    expect(addBusinessHours(sp('2026-12-18T17:00:00'), 2).toISOString()).toBe(sp('2026-12-21T10:00:00').toISOString());
  });
  it('antes das 9h começa às 9h; sábado vai para segunda', () => {
    expect(addBusinessHours(sp('2026-12-16T07:30:00'), 2).toISOString()).toBe(sp('2026-12-16T11:00:00').toISOString());
    expect(addBusinessHours(sp('2026-12-19T12:00:00'), 8).toISOString()).toBe(sp('2026-12-21T17:00:00').toISOString());
  });
  it('24h úteis atravessam o fim de semana (igual ao banco)', () => {
    expect(addBusinessHours(sp('2026-12-16T15:00:00'), 24).toISOString()).toBe(sp('2026-12-21T12:00:00').toISOString());
  });
  it('conta só o que falta em horário útil', () => {
    expect(businessMinutesLeft(sp('2026-12-18T17:30:00'), sp('2026-12-21T10:00:00'))).toBe(90);
    expect(businessMinutesLeft(sp('2026-12-21T11:00:00'), sp('2026-12-21T10:00:00'))).toBe(0);
    expect(supportDueText(sp('2026-12-18T17:30:00'), sp('2026-12-21T10:00:00'))).toBe('faltam 1h30 úteis');
    expect(supportDueText(sp('2026-12-21T09:40:00'), sp('2026-12-21T10:00:00'))).toBe('faltam 20 min úteis');
    expect(supportDueText(new Date(), null)).toBe('sem prazo garantido');
  });
  it('horário útil', () => {
    expect(isBusinessHour(sp('2026-12-16T10:00:00'))).toBe(true);
    expect(isBusinessHour(sp('2026-12-19T10:00:00'))).toBe(false);
    expect(isBusinessHour(sp('2026-12-16T18:00:00'))).toBe(false);
  });
});

describe('chamados e treinamento', () => {
  it('prazo por plano', () => {
    expect(supportResponseHours('deluxe')).toBe(2);
    expect(supportResponseHours('completo')).toBe(8);
    expect(supportResponseHours('pro')).toBe(24);
    expect(supportResponseHours('essencial')).toBeNull();
  });
  it('valida o chamado', () => {
    expect(ticketProblem('', 'curto')).toEqual({ subject: 'Escreva o assunto.', description: 'Conte um pouco mais (pelo menos 10 caracteres).' });
    expect(ticketProblem('Recibo', 'O recibo saiu sem logo.')).toEqual({});
  });
  it('anexo com nome seguro na pasta da empresa', () => {
    expect(supportAttachmentPath('c1', 'Foto da tela (1).png', 36)).toBe('c1/10-Foto-da-tela-1-.png');
  });
  it('dia do treinamento', () => {
    expect(trainingDayProblem('2026-12-15', '2026-12-15')).toMatch(/amanhã/);
    expect(trainingDayProblem('2026-12-19', '2026-12-15')).toMatch(/dia útil/);
    expect(trainingDayProblem('2026-12-16', '2026-12-15')).toBeNull();
  });
});
