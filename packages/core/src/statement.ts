/**
 * Extrato bancário (F4 T6): leitura de OFX (SGML ou XML) e CSV, hash da linha e sugestão de par. O arquivo é
 * lido no navegador; só as linhas vão para o banco. Datas 'aaaa-mm-dd' e valores em centavos.
 */

export interface StatementLine {
  /** 'aaaa-mm-dd' */
  date: string;
  description: string;
  /** Positivo = entrada, negativo = saída (centavos) */
  amountCents: number;
  /** Id da transação no banco (OFX FITID), quando existe */
  bankId?: string;
}

export type StatementStatus = 'pending' | 'matched' | 'divergent' | 'ignored';
export const STATEMENT_STATUS_LABEL: Record<StatementStatus, string> = {
  pending: 'Pendente',
  matched: 'Conciliado',
  divergent: 'Divergente',
  ignored: 'Ignorado',
};

const dia = (y: number, m: number, d: number): string | null => {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

/** "1.234,56" · "-1234.56" · "R$ 10,00" · "(50,00)" · "50,00-" → centavos (NaN se não for número) */
export function parseAmountCents(raw: string): number {
  let s = raw.trim().replace(/[R$\s ]/g, '');
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (s.endsWith('-')) {
    neg = true;
    s = s.slice(0, -1);
  }
  if (s.startsWith('-')) {
    neg = !neg;
    s = s.slice(1);
  } else if (s.startsWith('+')) s = s.slice(1);
  const virgula = s.lastIndexOf(',');
  const ponto = s.lastIndexOf('.');
  if (virgula > ponto) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  if (s === '' || !/^\d*\.?\d*$/.test(s)) return Number.NaN;
  const n = Number(s);
  if (!Number.isFinite(n)) return Number.NaN;
  const c = Math.round(n * 100);
  return neg ? -c : c;
}

/** "31/12/2026" · "31-12-26" · "2026-12-31" · "20261231120000" → 'aaaa-mm-dd' */
export function parseStatementDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) return dia(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    return dia(y, Number(m[2]), Number(m[1]));
  }
  return null;
}

/* OFX */

export function parseOFX(text: string): StatementLine[] {
  const blocos = text.split(/<STMTTRN>/i).slice(1);
  const tag = (b: string, nome: string) => b.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'))?.[1]?.trim() ?? '';
  const out: StatementLine[] = [];
  for (const raw of blocos) {
    const b = raw.split(/<\/STMTTRN>/i)[0] ?? '';
    const date = parseStatementDate(tag(b, 'DTPOSTED'));
    const amountCents = parseAmountCents(tag(b, 'TRNAMT'));
    if (!date || Number.isNaN(amountCents) || amountCents === 0) continue;
    const description = [tag(b, 'MEMO'), tag(b, 'NAME')].filter(Boolean).join(' · ') || tag(b, 'TRNTYPE') || 'Lançamento';
    const bankId = tag(b, 'FITID');
    out.push({ date, amountCents, description, ...(bankId ? { bankId } : {}) });
  }
  if (!out.length) throw new Error('Não achei lançamentos nesse OFX. Confira se é o extrato da conta (e não da fatura do cartão).');
  return out;
}

/* CSV */

export interface CSVTable {
  header: string[];
  rows: string[][];
  delimiter: string;
}

export function detectDelimiter(line: string): string {
  const contagem = [';', ',', '\t', '|'].map((d) => [d, line.split(d).length - 1] as const).sort((a, b) => b[1] - a[1]);
  return contagem[0]![1] > 0 ? contagem[0]![0] : ';';
}

/** CSV com aspas; o separador (; , tab |) é detectado na primeira linha. */
export function parseCSV(text: string): CSVTable {
  const limpo = text.replace(/^﻿/, '');
  const primeira = limpo.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const delimiter = detectDelimiter(primeira);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i]!;
    if (aspas) {
      if (c === '"' && limpo[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') aspas = false;
      else cell += c;
    } else if (c === '"') aspas = true;
    else if (c === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpo[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((x) => x)) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x)) rows.push(row);
  if (!rows.length) throw new Error('O arquivo está vazio.');
  const [header, ...body] = rows;
  return { header: header!, rows: body, delimiter };
}

export interface CSVMapping {
  date: number;
  description: number;
  amount: number;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Adivinha as colunas pelo cabeçalho (a pessoa confere na tela). */
export function guessMapping(header: string[]): Partial<CSVMapping> {
  const achar = (re: RegExp) => {
    const i = header.findIndex((h) => re.test(semAcento(h)));
    return i >= 0 ? i : undefined;
  };
  const r: Partial<CSVMapping> = {};
  const d = achar(/^data|date|^dt/);
  const ds = achar(/descri|histor|memo|lancamento|detalhe/);
  const v = achar(/^valor|amount|quantia|montante/);
  if (d !== undefined) r.date = d;
  if (ds !== undefined) r.description = ds;
  if (v !== undefined) r.amount = v;
  return r;
}

export function mapCSV(t: CSVTable, m: CSVMapping): StatementLine[] {
  const out: StatementLine[] = [];
  for (const r of t.rows) {
    const date = parseStatementDate(r[m.date] ?? '');
    const amountCents = parseAmountCents(r[m.amount] ?? '');
    if (!date || Number.isNaN(amountCents) || amountCents === 0) continue;
    out.push({ date, amountCents, description: (r[m.description] ?? '').trim() || 'Lançamento' });
  }
  if (!out.length) throw new Error('Nenhuma linha com data e valor válidos. Confira as colunas escolhidas.');
  return out;
}

/** Lê o arquivo pelo nome: .ofx, ou CSV (devolve a tabela para a pessoa conferir as colunas). */
export function statementKind(fileName: string, text: string): 'ofx' | 'csv' {
  return /\.ofx$/i.test(fileName) || /<OFX>|OFXHEADER/i.test(text.slice(0, 2000)) ? 'ofx' : 'csv';
}

/** Hash estável da linha (FNV-1a): reimportar o mesmo arquivo não duplica nada. */
export function lineHash(l: StatementLine): string {
  const chave = l.bankId ? `id:${l.bankId}` : `${l.date}|${l.amountCents}|${semAcento(l.description.trim()).replace(/\s+/g, ' ')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < chave.length; i++) {
    h ^= chave.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `ln_${(h >>> 0).toString(36)}`;
}

/* Sugestão de par */

export type CandidateKind = 'sale_payment' | 'receivable_payment' | 'purchase' | 'payable' | 'expense' | 'payroll';
export const CANDIDATE_KIND_LABEL: Record<CandidateKind, string> = {
  sale_payment: 'Venda',
  receivable_payment: 'Fiado recebido',
  purchase: 'Compra',
  payable: 'Conta a pagar',
  expense: 'Despesa',
  payroll: 'Pagamento da equipe',
};

export interface Candidate {
  kind: CandidateKind;
  id: string;
  label: string;
  date: string;
  /** Mesmo sinal do extrato: + entrada, − saída */
  amountCents: number;
}

export interface MatchSuggestion {
  candidate: Candidate;
  /** 0 a 1 */
  confidence: number;
  reasons: string[];
}

const palavras = (s: string) => new Set(semAcento(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000;

/** Valor igual (até 1 centavo) é obrigatório; data próxima e palavras em comum aumentam a confiança. */
export function scoreMatch(line: StatementLine, c: Candidate): MatchSuggestion | null {
  if (Math.abs(line.amountCents - c.amountCents) > 1) return null;
  const reasons = ['Mesmo valor'];
  let score = 0.6;
  const d = diasEntre(line.date, c.date);
  if (d === 0) {
    score += 0.25;
    reasons.push('Mesmo dia');
  } else if (d <= 3) {
    score += 0.18;
    reasons.push(`${d} ${d === 1 ? 'dia' : 'dias'} de diferença`);
  } else if (d <= 10) score += 0.06;
  else score -= 0.2;
  const a = palavras(line.description);
  const comum = [...palavras(c.label)].filter((w) => a.has(w));
  if (comum.length) {
    score += Math.min(0.15, comum.length * 0.07);
    reasons.push(`Descrição parecida (${comum.slice(0, 2).join(', ')})`);
  }
  return { candidate: c, confidence: Math.max(0, Math.min(1, Math.round(score * 100) / 100)), reasons };
}

export function suggestFor(line: StatementLine, candidates: Candidate[], used: ReadonlySet<string> = new Set(), limit = 3): MatchSuggestion[] {
  return candidates
    .filter((c) => !used.has(`${c.kind}:${c.id}`))
    .map((c) => scoreMatch(line, c))
    .filter((x): x is MatchSuggestion => !!x && x.confidence >= 0.5)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit);
}

export const confidenceLabel = (c: number): string => (c >= 0.85 ? 'Alta' : c >= 0.7 ? 'Média' : 'Baixa');
