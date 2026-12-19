"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownToLine, ArrowUpFromLine, ClipboardList, History, PackagePlus, SlidersHorizontal } from "lucide-react";
import { MOVEMENT_LABEL, formatQuantity, movementLabel, stockProfitPotential, stockStatus } from "@evo/core";
import { usePermissions, useProducts, useRecentMovements, useRestockList, useStockMovements, useVocab, type Product, type StockMovement } from "@evo/data";
import { webVocab } from "@/lib/business";
import { useQueryParam } from "@/lib/useQuery";
import { useCanSeeCost } from "@/lib/access";
import { productProfitPercent, unitProfit } from "@/lib/profit";
import { cn, dateTimeBR, int, money } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Modal";
import { Badge, Callout, Card, CountUp, EmptyState, PageHeader, PageSkeleton, SectionTag, Skeleton, Tabs } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { ProfitCell } from "@/components/ui/Profit";
import { LoadError } from "@/components/ui/LoadError";
import { LevelGate } from "@/components/layout/LockedModuleModal";
import { MoveForm, type MoveKind } from "@/components/features/stock/MoveForm";
import { RestockPanel } from "@/components/features/stock/RestockPanel";

type Filter = "todos" | "baixo" | "sem";

const KIND_TONE: Record<string, "sucesso" | "erro" | "aviso" | "info" | "neutral" | "lavanda"> = { initial: "neutral", entry: "sucesso", purchase: "sucesso", reversal: "info", sale: "lavanda", adjustment: "aviso", count: "aviso" };
const tone = (m: StockMovement) => (m.reason === "loss" || m.reason === "breakage" ? "erro" : (KIND_TONE[m.kind] ?? "neutral"));
const shortLabel = (m: StockMovement) => (m.reason === "loss" ? "Perda" : m.reason === "breakage" ? "Quebra" : m.reason === "count" ? "Inventário" : m.kind === "transfer" ? "Transferência" : (MOVEMENT_LABEL[m.kind] ?? m.kind));
const detail = (m: StockMovement) => m.note || (m.kind === "transfer" ? "Entre unidades" : movementLabel(m.kind, m.reason));

function Delta({ n, unit }: { n: number; unit?: string }) {
  return (
    <span className={cn("t-data whitespace-nowrap text-[13px]", n > 0 ? "text-sucesso-ink" : "text-erro-ink")}>
      {n > 0 ? "+" : "−"}
      {formatQuantity(Math.abs(n), unit)}
    </span>
  );
}

function ProductHistory({ product, onClose, canAdjust, onMove }: { product: Product | null; onClose: () => void; canAdjust: boolean; onMove: (kind: MoveKind) => void }) {
  const { data = [], isLoading, isError, refetch } = useStockMovements(product?.id ?? null);
  // o saldo de cada linha sai do saldo de hoje, voltando no tempo
  const rows = useMemo(
    () =>
      data.reduce<{ m: StockMovement; balance: number }[]>((acc, m) => {
        const last = acc.at(-1);
        acc.push({ m, balance: last ? last.balance - last.m.quantity : (product?.stock ?? 0) });
        return acc;
      }, []),
    [data, product?.stock],
  );
  return (
    <Drawer
      open={!!product}
      onClose={onClose}
      title={product?.name ?? "Histórico"}
      description={product ? `Saldo atual: ${formatQuantity(product.stock, product.unit)} · mínimo ${formatQuantity(product.minStock, product.unit)}` : undefined}
      footer={
        canAdjust && (
          <>
            <Button variant="secondary" icon={<SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />} onClick={() => onMove("count")}>
              Ajustar
            </Button>
            <Button variant="primary" icon={<PackagePlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => onMove("entry")}>
              Entrada
            </Button>
          </>
        )
      }
    >
      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState illustration="box" title="Sem movimentações ainda" description="As vendas, compras e ajustes deste produto vão aparecer aqui." />
      ) : (
        <ol className="space-y-2">
          {rows.map(({ m, balance }) => (
            <li key={m.id} className="flex items-center gap-3 rounded-[14px] border border-[var(--line-light)] px-3.5 py-2.5">
              <Badge tone={tone(m)}>{shortLabel(m)}</Badge>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] text-ink" title={detail(m)}>
                  {detail(m)}
                </span>
                <span className="t-caption block text-ink-soft">{dateTimeBR(m.createdAt)}</span>
              </span>
              <span className="text-right">
                <Delta n={m.quantity} unit={product?.unit} />
                <span className="t-caption block text-ink-soft">saldo {formatQuantity(balance, product?.unit)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}

function StockInner() {
  const seeCost = useCanSeeCost();
  const reduce = useReducedMotion();
  const vocab = webVocab(useVocab());
  const { can } = usePermissions();
  const canAdjust = can("adjust_stock");
  const { data: all = [], isLoading, isError, refetch } = useProducts();
  const { data: recent = [] } = useRecentMovements(12);
  const { data: restock = [] } = useRestockList();
  const [produtoParam, clearProduto] = useQueryParam("produto");
  const [ajustar, clearAjustar] = useQueryParam("ajustar");
  const [filtroParam] = useQueryParam("filtro");
  const [abaParam] = useQueryParam("aba");
  const [tab, setTab] = useState<"saldo" | "repor">(abaParam === "repor" ? "repor" : "saldo");
  // vindo de "Ajustar estoque" (venda sem saldo): abre já no produto certo
  const [move, setMove] = useState<{ productId?: string; type?: MoveKind } | null>(ajustar ? { productId: ajustar, type: "count" } : null);
  const [moveKey, setMoveKey] = useState(0);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>(filtroParam === "acabando" ? "baixo" : "todos");

  useEffect(() => {
    if (produtoParam) {
      setHistoryId(produtoParam);
      clearProduto();
    }
  }, [produtoParam, clearProduto]);

  const products = useMemo(() => all.filter((p) => p.trackStock && p.active), [all]);
  const level = (p: Product) => stockStatus(p.stock, p.minStock);
  const low = products.filter((p) => level(p) !== "ok").sort((a, b) => a.stock - b.stock);
  const totals = useMemo(
    () => ({
      units: products.reduce((s, p) => s + Math.max(0, p.stock), 0),
      value: products.reduce((s, p) => s + Math.max(0, p.stock) * (p.costCents ?? 0), 0) / 100,
      potential: products.filter((p) => p.kind === "product").reduce((s, p) => s + stockProfitPotential(p.stock, p.priceCents, p.costCents ?? 0), 0) / 100,
    }),
    [products],
  );
  const filtered = useMemo(
    () => products.filter((p) => matches(q, p.name, p.categoryName, p.sku ?? "") && (filter === "todos" || (filter === "baixo" ? level(p) === "low" : level(p) === "out"))),
    [products, q, filter],
  );
  const { sorted, key, dir, toggle } = useSort(filtered, "name", { name: (p) => p.name, stock: (p) => p.stock, min: (p) => p.minStock });

  const openMove = (m: { productId?: string; type?: MoveKind }) => {
    setMoveKey((k) => k + 1);
    setMove(m);
  };
  const closeMove = () => {
    setMove(null);
    if (ajustar) clearAjustar();
  };

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message="Não deu para carregar o estoque." onRetry={() => void refetch()} />;

  const opened = all.find((p) => p.id === historyId) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Estoque</SectionTag>}
        first="Meu estoque."
        second="Saldo, entradas e saídas num lugar só."
        actions={
          <div className="flex flex-wrap gap-2">
            <LevelGate module="stock" level="avancado" title="Inventário" compact>
              <Button variant="secondary" icon={<ClipboardList className="h-4 w-4" strokeWidth={1.75} />} href="/estoque/contagem">
                Inventário
              </Button>
            </LevelGate>
            {canAdjust && (
              <Button variant="primary" icon={<SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />} onClick={() => openMove({})} disabled={!products.length}>
                Movimentar
              </Button>
            )}
          </div>
        }
      />

      {products.length === 0 ? (
        <Card>
          <EmptyState
            illustration="box"
            title={`Nenhum ${vocab.product} com estoque ainda`}
            description={`Cadastre um ${vocab.product} com quantidade e ele aparece aqui. Serviços não entram no estoque.`}
            action={
              <Button variant="primary" href="/produtos?novo=1" icon={<PackagePlus className="h-4 w-4" strokeWidth={1.75} />}>
                Cadastrar {vocab.product}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Unidades em estoque", value: totals.units, fmt: (v: number) => `${int(Math.round(v))} un.`, cost: false },
              { label: "Valor parado (pelo custo)", value: totals.value, fmt: money, cost: true },
              { label: "Lucro se vender tudo", value: totals.potential, fmt: money, cost: true },
            ]
              .filter((k) => seeCost || !k.cost)
              .map((k) => (
                <Card key={k.label} className="p-5">
                  <p className="text-[14px] text-ink-soft">{k.label}</p>
                  <p className="t-kpi mt-1">
                    <CountUp value={k.value} format={k.fmt} duration={0.6} />
                  </p>
                </Card>
              ))}
          </div>

          <AnimatePresence initial={false}>
            {low.length > 0 && (
              <Callout
                tone="aviso"
                title={`${low.length} ${low.length > 1 ? "itens abaixo" : "item abaixo"} do mínimo`}
                action={
                  <>
                    <Button size="sm" variant="secondary" onClick={() => setTab("repor")}>
                      Ver o que repor
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setTab("saldo");
                        setFilter(low.some((p) => level(p) === "low") ? "baixo" : "sem");
                      }}
                    >
                      Ver na lista
                    </Button>
                  </>
                }
              >
                {low
                  .slice(0, 4)
                  .map((p) => `${p.name} (${formatQuantity(p.stock)}/${formatQuantity(p.minStock)})`)
                  .join(", ")}
                {low.length > 4 && ` e mais ${low.length - 4}`}.
              </Callout>
            )}
          </AnimatePresence>

          <Tabs
            id="estoque-aba"
            value={tab}
            onChange={setTab}
            items={[
              { value: "saldo", label: "Saldo" },
              { value: "repor", label: restock.length ? `O que repor · ${restock.length}` : "O que repor" },
            ]}
          />

          {tab === "repor" ? (
            <Card className="overflow-hidden pt-4 sm:pt-5">
              <RestockPanel />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                <SearchInput value={q} onChange={setQ} placeholder={`Buscar ${vocab.product} ou categoria`} />
                <FilterChips
                  label="Situação"
                  value={filter}
                  onChange={setFilter}
                  items={[
                    { value: "todos", label: "Todos", count: products.length },
                    { value: "baixo", label: "Abaixo do mínimo", count: products.filter((p) => level(p) === "low").length },
                    { value: "sem", label: "Sem estoque", count: products.filter((p) => level(p) === "out").length },
                  ]}
                />
              </div>
              {sorted.length === 0 ? (
                <EmptyState illustration="search" title="Nada por aqui" description="Mude a busca ou o filtro." />
              ) : (
                <TableShell minWidth={760}>
                  <thead>
                    <tr className="bg-lav-clara/40">
                      <SortHeader label={vocab.Product} active={key === "name"} dir={dir} onClick={() => toggle("name")} />
                      <SortHeader label="Saldo" align="right" active={key === "stock"} dir={dir} onClick={() => toggle("stock")} />
                      <SortHeader label="Mínimo" align="right" active={key === "min"} dir={dir} onClick={() => toggle("min")} />
                      <Th>Situação</Th>
                      {seeCost && <Th align="right">Lucro por un.</Th>}
                      <Th align="right">
                        <span className="sr-only">Ações</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((p, i) => {
                      const st = level(p);
                      const price = p.priceCents / 100;
                      const cost = p.costCents === null ? null : p.costCents / 100;
                      return (
                        <motion.tr key={p.id} className={trClass} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : Math.min(i, 12) * 0.02 }}>
                          <td className={tdClass}>
                            <span className="block text-ink">{p.name}</span>
                            <span className="t-caption text-ink-soft">{p.kind === "supply" ? "Insumo" : p.categoryName || "Sem categoria"}</span>
                          </td>
                          <td className={cn(tdClass, "t-data whitespace-nowrap text-right")}>{formatQuantity(p.stock, p.unit)}</td>
                          <td className={cn(tdClass, "t-data whitespace-nowrap text-right text-ink-soft")}>{formatQuantity(p.minStock, p.unit)}</td>
                          <td className={tdClass}>{st === "ok" ? <Badge tone="sucesso">Ok</Badge> : st === "low" ? <Badge tone="aviso">Baixo</Badge> : <Badge tone="erro">Sem estoque</Badge>}</td>
                          {seeCost && (
                            <td className={cn(tdClass, "text-right")}>
                              {p.kind === "supply" || cost === null ? <span className="text-ink-soft">—</span> : <ProfitCell profit={unitProfit(price, cost)} percent={productProfitPercent(price, cost)} />}
                            </td>
                          )}
                          <td className={tdClass}>
                            <div className="flex justify-end gap-1">
                              {canAdjust && (
                                <>
                                  <Button size="icon-sm" variant="ghost" aria-label={`Dar entrada em ${p.name}`} title="Entrada" onClick={() => openMove({ productId: p.id, type: "entry" })}>
                                    <ArrowDownToLine className="h-4 w-4" strokeWidth={1.75} />
                                  </Button>
                                  <Button size="icon-sm" variant="ghost" aria-label={`Ajustar ${p.name}`} title="Ajustar" onClick={() => openMove({ productId: p.id, type: "count" })}>
                                    <ArrowUpFromLine className="h-4 w-4" strokeWidth={1.75} />
                                  </Button>
                                </>
                              )}
                              <Button size="icon-sm" variant="ghost" aria-label={`Histórico de ${p.name}`} title="Histórico" onClick={() => setHistoryId(p.id)}>
                                <History className="h-4 w-4" strokeWidth={1.75} />
                              </Button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </TableShell>
              )}
            </Card>
          )}

          <Card className="p-5 sm:p-6">
            <h2 className="t-h5 text-ink">Últimas movimentações</h2>
            {recent.length === 0 ? (
              <p className="mt-3 text-[14px] text-ink-soft">Quando você vender, comprar ou ajustar, aparece aqui. Vendas baixam sozinhas e cancelamentos devolvem.</p>
            ) : (
              <ol className="mt-4 grid gap-2 md:grid-cols-2">
                {recent.map((m) => {
                  const p = all.find((x) => x.id === m.productId);
                  return (
                    <li key={m.id} className="flex min-w-0 items-center gap-3 rounded-[14px] border border-[var(--line-light)] bg-white px-3.5 py-2.5">
                      <Badge tone={tone(m)}>{shortLabel(m)}</Badge>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] text-ink">{p?.name ?? "Item fora da lista"}</span>
                        <span className="t-caption block truncate text-ink-soft">
                          {detail(m)} · {dateTimeBR(m.createdAt)}
                        </span>
                      </span>
                      <Delta n={m.quantity} unit={p?.unit} />
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </>
      )}

      {canAdjust && <MoveForm key={moveKey} open={!!move} onClose={closeMove} products={products} productId={move?.productId} type={move?.type} />}
      <ProductHistory
        product={opened}
        onClose={() => setHistoryId(null)}
        canAdjust={canAdjust}
        onMove={(type) => {
          if (!opened) return;
          setHistoryId(null);
          openMove({ productId: opened.id, type });
        }}
      />
    </div>
  );
}

export default function StockPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StockInner />
    </Suspense>
  );
}
