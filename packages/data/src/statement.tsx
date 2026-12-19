import { lineHash, type Candidate, type CandidateKind, type StatementLine, type StatementStatus } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

/** Linha do extrato guardada (F4 T6). */
export interface BankLine {
  id: string;
  date: string;
  description: string;
  amountCents: number;
  status: StatementStatus;
  matchKind: CandidateKind | 'income' | null;
  matchId: string | null;
  note: string | null;
}

export function useStatementLines(from: string, to: string, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['statement-lines', companyId, from, to],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<BankLine[]> => {
      const { data, error } = await client
        .from('statement_lines')
        .select('id, posted_on, description, amount_cents, status, match_kind, match_id, note')
        .eq('company_id', companyId!)
        .gte('posted_on', from)
        .lte('posted_on', to)
        .order('posted_on', { ascending: false })
        .limit(2000);
      if (error) fail(error);
      return (data ?? []).map((l) => ({
        id: l.id,
        date: l.posted_on,
        description: l.description,
        amountCents: Number(l.amount_cents),
        status: l.status as StatementStatus,
        matchKind: l.match_kind as BankLine['matchKind'],
        matchId: l.match_id,
        note: l.note,
      }));
    },
  });
}

export function useReconcileCandidates(from: string, to: string, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['reconcile-candidates', companyId, from, to],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<Candidate[]> => {
      const { data, error } = await client.rpc('reconcile_candidates', { p_company: companyId!, p_from: from, p_to: to });
      if (error) fail(error);
      return (data ?? []).map((c) => ({ kind: c.kind as CandidateKind, id: c.id, label: c.label, date: c.on_date, amountCents: Number(c.amount_cents) }));
    },
  });
}

function useInvalidarExtrato() {
  const { active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return () =>
    Promise.all(['statement-lines', 'statement-imports', 'reconcile-candidates', 'expenses', 'dre', 'cash-flow'].map((k) => qc.invalidateQueries({ queryKey: [k, companyId] })));
}

export function useImportStatement() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const invalidar = useInvalidarExtrato();
  return useMutation({
    mutationFn: async (v: { fileName: string; source: 'ofx' | 'csv'; lines: StatementLine[] }) => {
      const linhas = v.lines.map((l) => ({ hash: lineHash(l), date: l.date, description: l.description, amount_cents: l.amountCents, bank_id: l.bankId ?? null }));
      const { data, error } = await client.rpc('import_statement', { p_company: companyId!, p_file_name: v.fileName, p_source: v.source, p_lines: linhas });
      if (error) fail(error);
      const r = (data ?? {}) as { total?: number; new?: number; skipped?: number };
      return { total: r.total ?? 0, novas: r.new ?? 0, repetidas: r.skipped ?? 0 };
    },
    onSuccess: () => invalidar(),
  });
}

export function useMatchLine() {
  const { client } = useCompany();
  const invalidar = useInvalidarExtrato();
  return useMutation({
    mutationFn: async (v: { lineId: string; kind: CandidateKind; matchId: string }) => {
      const { error } = await client.rpc('match_statement_line', { p_line: v.lineId, p_kind: v.kind, p_match: v.matchId });
      if (error) fail(error);
    },
    onSuccess: () => invalidar(),
  });
}

export function useSetLineStatus() {
  const { client } = useCompany();
  const invalidar = useInvalidarExtrato();
  return useMutation({
    mutationFn: async (v: { lineId: string; status: 'pending' | 'divergent' | 'ignored'; note?: string }) => {
      const { error } = await client.rpc('set_statement_line_status', { p_line: v.lineId, p_status: v.status, ...(v.note ? { p_note: v.note } : {}) });
      if (error) fail(error);
    },
    onSuccess: () => invalidar(),
  });
}

export function useCreateEntryFromLine() {
  const { client } = useCompany();
  const invalidar = useInvalidarExtrato();
  return useMutation({
    mutationFn: async (v: { lineId: string; category?: string }) => {
      const { error } = await client.rpc('create_entry_from_line', { p_line: v.lineId, ...(v.category ? { p_category: v.category } : {}) });
      if (error) fail(error);
    },
    onSuccess: () => invalidar(),
  });
}

/** Arquivo de extrato já importado. */
export interface StatementImport {
  id: string;
  fileName: string;
  source: 'ofx' | 'csv';
  total: number;
  added: number;
  createdAt: string;
}

export function useStatementImports(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['statement-imports', companyId],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<StatementImport[]> => {
      const { data, error } = await client
        .from('statement_imports')
        .select('id, file_name, source, lines_total, lines_new, created_at')
        .eq('company_id', companyId!)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) fail(error);
      return (data ?? []).map((i) => ({ id: i.id, fileName: i.file_name, source: i.source as 'ofx' | 'csv', total: i.lines_total, added: i.lines_new, createdAt: i.created_at }));
    },
  });
}
