/** Datas sempre no fuso de São Paulo, mostradas como dd/mm/aaaa. */

export const TIME_ZONE = 'America/Sao_Paulo';

const fmtData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const fmtDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const fmtIso = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "2026-12-07T15:00:00Z" -> "07/12/2026" (no fuso de SP). Aceita "aaaa-mm-dd" como data pura. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [a, m, d] = value.split('-');
    return `${d}/${m}/${a}`;
  }
  return fmtData.format(new Date(value));
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  return fmtDataHora.format(new Date(value)).replace(',', '');
}

/** Dia de hoje (ou de `date`) em SP, como "aaaa-mm-dd". */
export function isoDay(date: Date = new Date()): string {
  return fmtIso.format(date);
}

/** Soma dias a "aaaa-mm-dd". */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Primeiro dia do mês de "aaaa-mm-dd". */
export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** Início do dia em SP (−03:00) como ISO, para filtrar timestamptz. */
export function startOfDayISO(day: string): string {
  return `${day}T00:00:00-03:00`;
}

const fmtHora = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' });

/** Saudação pela hora de São Paulo: 5h–11h59 "Bom dia", 12h–17h59 "Boa tarde", o resto "Boa noite". */
export function saudacao(agora: Date = new Date()): 'Bom dia' | 'Boa tarde' | 'Boa noite' {
  const h = Number(fmtHora.format(agora));
  if (h >= 5 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** Máscara de data enquanto digita: "21051990" vira "21/05/1990". */
export function mascararData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "25/12/2026" vira "2026-12-25". Data incompleta ou que não existe (31/02) vira null. */
export function isoFromBR(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.getUTCDate() !== Number(m[1]) || d.getUTCMonth() + 1 !== Number(m[2]) ? null : iso;
}
