"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { CHARGE_METHOD_LABEL, CHARGE_STATUS_LABEL, chargeStatus, formatDate, isoDay, type ChargeStatus } from "@evo/core";
import { useCharges, useFeature, useGatewayAccount, type Charge } from "@evo/data";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Callout, Card, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { FilterChips, SearchInput, TableShell, Th, matches, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { ChargeBadge, ChargeDetail, ChargeModal } from "@/components/features/charges/ChargeParts";
import { RemindersPanel } from "@/components/features/charges/RemindersPanel";

type Filtro = ChargeStatus | "all";

function ChargesList() {
  const allowed = useFeature("cobranca");
  const conta = useGatewayAccount();
  const lista = useCharges();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filtro>("all");
  const [novo, setNovo] = useState(false);
  const [aberta, setAberta] = useState<Charge | null>(null);
  const hoje = isoDay();

  const todas = useMemo(() => lista.data ?? [], [lista.data]);
  const resumo = useMemo(() => {
    const r = { abertas: 0, vencidas: 0, pagasMes: 0 };
    for (const c of todas) {
      const s = chargeStatus(c, hoje);
      if (s === "pending") r.abertas += c.amountCents;
      if (s === "overdue") r.vencidas += c.amountCents;
      if (s === "paid" && c.paidAt && c.paidAt.slice(0, 7) === hoje.slice(0, 7)) r.pagasMes += c.paidCents ?? c.amountCents;
    }
    return r;
  }, [todas, hoje]);

  if (!allowed)
    return (
      <Callout tone="info" title="Faz parte do plano Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
        Cobre clientes pela sua conta Asaas. Quando pagam, o fiado é baixado sozinho e você recebe um aviso.
      </Callout>
    );
  if (lista.isLoading) return <PageSkeleton />;
  if (lista.isError) return <LoadError message={errorText(lista.error)} onRetry={() => void lista.refetch()} />;

  const contagem: Record<string, number> = { all: todas.length };
  for (const c of todas) {
    const s = chargeStatus(c, hoje);
    contagem[s] = (contagem[s] ?? 0) + 1;
  }
  const linhas = todas.filter((c) => (f === "all" || chargeStatus(c, hoje) === f) && matches(q, c.customerName, c.description, String(c.number)));

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setNovo(true)}>Nova cobrança</Button>
      </div>
      {!conta.isLoading && !conta.data && (
        <Callout tone="info" title="Ligue a sua conta Asaas para cobrar" action={<Button size="sm" variant="primary" href="/configuracoes?aba=cobranca">Ligar o Asaas</Button>}>
          O dinheiro cai direto na conta do seu negócio. O Evo só cria a cobrança e dá baixa quando o cliente paga.
        </Callout>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { rotulo: "Em aberto", valor: resumo.abertas, erro: false },
          { rotulo: "Vencidas", valor: resumo.vencidas, erro: resumo.vencidas > 0 },
          { rotulo: "Recebidas no mês", valor: resumo.pagasMes, erro: false },
        ].map((k) => (
          <Card key={k.rotulo} className="p-5">
            <p className="t-caption text-ink-soft">{k.rotulo}</p>
            <p className={cn("t-data mt-1 text-[22px]", k.erro ? "text-erro-ink" : "text-ink")}>{brl(k.valor)}</p>
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-5">
          <FilterChips
            value={f}
            onChange={setF}
            label="Filtrar por situação"
            items={(["all", "pending", "overdue", "paid", "canceled"] as const).map((s) => ({ value: s, label: s === "all" ? "Todas" : CHARGE_STATUS_LABEL[s], count: contagem[s] ?? 0 }))}
          />
          <SearchInput id="ch-busca" value={q} onChange={setQ} placeholder="Buscar cliente ou nº" className="ml-auto w-full sm:w-64" />
        </div>
        {linhas.length === 0 ? (
          <EmptyState
            title={todas.length ? "Nada com esse filtro" : "Nenhuma cobrança ainda"}
            description={todas.length ? "Troque o filtro ou a busca." : "Crie uma cobrança avulsa ou cobre um fiado do cliente."}
            className="py-10"
          />
        ) : (
          <TableShell minWidth={720}>
            <thead>
              <tr>
                <Th className="pl-5">Nº</Th>
                <Th>Cliente</Th>
                <Th>Forma</Th>
                <Th>Vencimento</Th>
                <Th>Situação</Th>
                <Th align="right" className="pr-5">Valor</Th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((c) => (
                <tr key={c.id} className={cn(trClass, "cursor-pointer")} onClick={() => setAberta(c)}>
                  <td className={cn(tdClass, "pl-5 t-data")}>
                    <button type="button" className="underline-offset-2 hover:underline" onClick={() => setAberta(c)}>{c.number}</button>
                  </td>
                  <td className={tdClass}>
                    <span className="block text-ink">{c.customerName}</span>
                    <span className="t-caption block text-ink-soft">{c.description}</span>
                  </td>
                  <td className={tdClass}>{CHARGE_METHOD_LABEL[c.method]}</td>
                  <td className={cn(tdClass, "whitespace-nowrap")}>{formatDate(c.dueOn)}</td>
                  <td className={tdClass}><ChargeBadge charge={c} /></td>
                  <td className={cn(tdClass, "t-data pr-5 text-right")}>{brl(c.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
      {novo && <ChargeModal onClose={() => setNovo(false)} />}
      {aberta && <ChargeDetail charge={todas.find((c) => c.id === aberta.id) ?? aberta} onClose={() => setAberta(null)} />}
    </div>
  );
}

type Aba = "cobrancas" | "lembretes";

function ChargesPageInner() {
  const params = useSearchParams();
  const router = useRouter();
  const temLembretes = useFeature("lembretes-whatsapp");
  const aba: Aba = params.get("aba") === "lembretes" ? "lembretes" : "cobrancas";
  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Vendas</SectionTag>} first="Cobranças." second="Pix, boleto e cartão com baixa sozinha." />
      <Tabs
        id="cob-abas"
        value={aba}
        onChange={(v: Aba) => router.replace(v === "lembretes" ? "/cobrancas?aba=lembretes" : "/cobrancas")}
        items={[
          { value: "cobrancas", label: "Cobranças" },
          { value: "lembretes", label: "Lembretes" },
        ]}
      />
      {aba === "cobrancas" ? (
        <ChargesList />
      ) : temLembretes ? (
        <RemindersPanel />
      ) : (
        <Callout tone="info" title="Faz parte do plano Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
          O Evo monta a fila de lembretes dos fiados e cobranças; você toca e o WhatsApp abre com a mensagem pronta.
        </Callout>
      )}
    </div>
  );
}

export default function ChargesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChargesPageInner />
    </Suspense>
  );
}
