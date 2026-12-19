"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownLeft, ArrowUpRight, PackagePlus, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { ADJUSTMENT_REASONS, adjustStockSchema, formatDateTime, formatQuantity, movementLabel, quantityUnitError, stockStatus, unitAllowsFraction, type AdjustStockValues } from "@evo/core";
import { usePermissions, useProducts, useRestockList, useStockMovements, useAdjustStock, type Product } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Drawer, Modal } from "@/components/ui/Modal";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Card, EmptyState, PageHeader, PageSkeleton, SectionTag, Skeleton, Tabs } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { StockBadge } from "@/components/features/products/StockBadge";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { RestockPanel } from "@/components/features/stock/RestockPanel";

type Filter = "todos" | "acabando" | "sem";

/** Campo de quantidade que começa vazio (não "0"): digitar 123 não vira "0123". */
const VAZIO = undefined as unknown as number;

function AdjustModal({ product, mode, onClose }: { product: Product | null; mode: "entry" | "adjustment"; onClose: () => void }) {
  const adjust = useAdjustStock();
  const [confirming, setConfirming] = useState<AdjustStockValues | null>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<AdjustStockValues>({ resolver: zodResolver(adjustStockSchema), defaultValues: { mode, quantity: VAZIO, note: "" } });
  useEffect(() => {
    if (product) reset({ mode, quantity: VAZIO, note: "", reason: mode === "adjustment" ? "loss" : undefined });
    setConfirming(null);
  }, [product, mode, reset]);
  const [direction, setDirection] = useState<"minus" | "plus">("minus");
  const reason = useWatch({ control, name: "reason" });

  const send = async (v: AdjustStockValues) => {
    if (!product) return;
    try {
      const saldo = await adjust.mutateAsync({ productId: product.id, values: v });
      toast.success(v.mode === "entry" ? "Entrada registrada" : "Ajuste registrado", { description: `${product.name}: agora ${formatQuantity(saldo, product.unit)}` });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  // Ajuste não volta: pede confirmação. Entrada não.
  const onSubmit = (v: AdjustStockValues) => {
    const valor = { ...v, quantity: v.mode === "adjustment" && direction === "minus" ? -Math.abs(v.quantity) : Math.abs(v.quantity) };
    const erroUnidade = product ? quantityUnitError(valor.quantity, product.unit) : null;
    if (erroUnidade) return void toast.error(erroUnidade);
    if (v.mode === "adjustment") setConfirming(valor);
    else void send(valor);
  };

  const step = product && unitAllowsFraction(product.unit) ? "0.001" : "1";
  const title = mode === "entry" ? "Entrada de estoque" : "Ajustar estoque";

  return (
    <Modal
      open={!!product}
      onClose={onClose}
      title={confirming ? "Confirmar ajuste?" : title}
      description={product ? `${product.name} · saldo atual ${formatQuantity(product.stock, product.unit)}` : undefined}
      footer={
        confirming ? (
          <>
            <Button variant="secondary" onClick={() => setConfirming(null)}>
              Voltar
            </Button>
            <Button variant="danger" loading={adjust.isPending} onClick={() => void send(confirming)}>
              Confirmar ajuste
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" form="adjust-form" loading={adjust.isPending}>
              {mode === "entry" ? "Registrar entrada" : "Continuar"}
            </Button>
          </>
        )
      }
    >
      {confirming && product ? (
        <p className="text-[15px] text-ink">
          O saldo de <strong>{product.name}</strong> vai de {formatQuantity(product.stock, product.unit)} para <strong>{formatQuantity(product.stock + confirming.quantity, product.unit)}</strong>. O ajuste fica no
          histórico e não pode ser desfeito, só corrigido com outro ajuste.
        </p>
      ) : (
        <form id="adjust-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {mode === "adjustment" && (
            <Tabs
              id="adj-direcao"
              value={direction}
              onChange={setDirection}
              items={[
                { value: "minus", label: "Tirar do estoque" },
                { value: "plus", label: "Somar ao estoque" },
              ]}
            />
          )}
          <Field label={mode === "entry" ? "Quantidade que chegou" : "Quantidade"} htmlFor="adj-qty" error={errors.quantity?.message}>
            <Input id="adj-qty" data-autofocus type="number" inputMode="decimal" min={0} step={step} className="t-data" invalid={!!errors.quantity} onFocus={(e) => e.target.select()} {...register("quantity", { valueAsNumber: true })} />
          </Field>
          {mode === "adjustment" && (
            <Field label="Motivo" htmlFor="adj-reason" error={errors.reason?.message}>
              <Controller
                control={control}
                name="reason"
                render={({ field }) => (
                  <Select id="adj-reason" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value)}>
                    {ADJUSTMENT_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </Select>
                )}
              />
            </Field>
          )}
          <Field label="Observação" htmlFor="adj-note" error={errors.note?.message} optional={!(mode === "adjustment" && reason === "other")}>
            <Textarea id="adj-note" rows={2} placeholder={mode === "entry" ? "Ex.: nota 1234 do fornecedor" : "Ex.: caiu no chão"} {...register("note")} />
          </Field>
        </form>
      )}
    </Modal>
  );
}

function History({ product, onClose, canAdjust, onAdjust }: { product: Product | null; onClose: () => void; canAdjust: boolean; onAdjust: (mode: "entry" | "adjustment") => void }) {
  const { data = [], isLoading, isError, refetch } = useStockMovements(product?.id ?? null);
  return (
    <Drawer
      open={!!product}
      onClose={onClose}
      title={product?.name ?? "Item"}
      description={product ? `Saldo: ${formatQuantity(product.stock, product.unit)} · mínimo ${formatQuantity(product.minStock, product.unit)}` : undefined}
      footer={
        canAdjust && (
          <>
            <Button variant="secondary" icon={<SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />} onClick={() => onAdjust("adjustment")}>
              Ajustar
            </Button>
            <Button variant="primary" icon={<PackagePlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => onAdjust("entry")}>
              Entrada
            </Button>
          </>
        )
      }
    >
      <h3 className="t-tag mb-3 text-indigo">Histórico de movimentos</h3>
      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <p className="text-[14px] text-ink-soft">Nenhum movimento ainda. Entradas, vendas e ajustes aparecem aqui.</p>
      ) : (
        <ul className="divide-y divide-[var(--line-light)]">
          {data.map((m) => (
            <li key={m.id} className="flex items-start gap-3 py-3">
              <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", m.quantity > 0 ? "bg-sucesso/15 text-sucesso-ink" : "bg-erro/10 text-erro-ink")}>
                {m.quantity > 0 ? <ArrowDownLeft className="h-4 w-4" aria-hidden /> : <ArrowUpRight className="h-4 w-4" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] text-ink">{movementLabel(m.kind, m.reason)}</span>
                <span className="t-caption block text-ink-soft">
                  {formatDateTime(m.createdAt)}
                  {m.note ? ` · ${m.note}` : ""}
                </span>
              </span>
              <span className={cn("t-data text-[14px]", m.quantity > 0 ? "text-sucesso-ink" : "text-erro-ink")}>
                {m.quantity > 0 ? "+" : "−"}
                {formatQuantity(Math.abs(m.quantity), product?.unit)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}

function StockInner() {
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const { can } = usePermissions();
  const canAdjust = can("adjust_stock");
  const [produtoParam, clearProduto] = useQueryParam("produto");
  const [filtroParam] = useQueryParam("filtro");
  const [abaParam] = useQueryParam("aba");
  const [aba, setAba] = useState<"saldo" | "repor">(abaParam === "repor" ? "repor" : "saldo");
  const { data: repor = [] } = useRestockList();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>(filtroParam === "acabando" ? "acabando" : "todos");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adjust, setAdjust] = useState<{ id: string; mode: "entry" | "adjustment" } | null>(null);

  useEffect(() => {
    if (produtoParam) {
      setOpenId(produtoParam);
      clearProduto();
    }
  }, [produtoParam, clearProduto]);

  const tracked = useMemo(() => products.filter((p) => p.trackStock && p.active), [products]);
  const status = (p: Product) => stockStatus(p.stock, p.minStock);
  const counts = useMemo(() => ({ todos: tracked.length, acabando: tracked.filter((p) => status(p) === "low").length, sem: tracked.filter((p) => status(p) === "out").length }), [tracked]);
  const filtered = useMemo(
    () => tracked.filter((p) => matches(q, p.name, p.categoryName, p.sku ?? "") && (filter === "todos" || (filter === "acabando" ? status(p) === "low" : status(p) === "out"))),
    [tracked, q, filter],
  );
  const { sorted, key, dir, toggle } = useSort(filtered, "name", { name: (p) => p.name, stock: (p) => p.stock, min: (p) => p.minStock });

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message="Não deu para carregar o estoque." onRetry={() => void refetch()} />;

  const opened = products.find((p) => p.id === openId) ?? null;
  const adjusting = adjust ? (products.find((p) => p.id === adjust.id) ?? null) : null;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag n={7}>Estoque</SectionTag>} first="Meu estoque." second="Saldo em tempo real, item por item." actions={<Button href="/estoque/contagem" variant="secondary">Contagem de inventário</Button>} />
      <Tabs
        id="estoque-aba"
        value={aba}
        onChange={setAba}
        items={[
          { value: "saldo", label: "Saldo" },
          { value: "repor", label: repor.length ? `O que repor · ${repor.length}` : "O que repor" },
        ]}
      />

      {aba === "repor" ? (
        <Card className="overflow-hidden pt-4 sm:pt-5">
          <RestockPanel />
        </Card>
      ) : (
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar item" />
          <FilterChips
            label="Filtrar"
            value={filter}
            onChange={setFilter}
            items={[
              { value: "todos", label: "Todos", count: counts.todos },
              { value: "acabando", label: "Está acabando", count: counts.acabando },
              { value: "sem", label: "Sem estoque", count: counts.sem },
            ]}
          />
        </div>
        {tracked.length === 0 ? (
          <EmptyState
            illustration="box"
            title="Nenhum item com estoque"
            description="Cadastre produtos ou insumos com “Controlar estoque” ligado para acompanhar o saldo aqui."
            action={
              <Button variant="secondary" href="/produtos?novo=1">
                Cadastrar produto
              </Button>
            }
          />
        ) : sorted.length === 0 ? (
          <EmptyState
            illustration="search"
            title="Nada encontrado"
            description="Tente outro nome ou outro filtro."
            action={
              <Button variant="secondary" onClick={() => (setQ(""), setFilter("todos"))}>
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <TableShell minWidth={560}>
            <thead>
              <tr>
                <SortHeader label="Item" active={key === "name"} dir={dir} onClick={() => toggle("name")} className="pl-5" />
                <SortHeader label="Saldo" active={key === "stock"} dir={dir} onClick={() => toggle("stock")} />
                <SortHeader label="Mínimo" active={key === "min"} dir={dir} onClick={() => toggle("min")} className="hidden sm:table-cell" />
                <Th align="right" className="pr-5">
                  <span className="sr-only">Ações</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className={cn(trClass, "cursor-pointer")} onClick={() => setOpenId(p.id)}>
                  <td className={cn(tdClass, "pl-5")}>
                    <span className="block text-ink">{p.name}</span>
                    <span className="t-caption block text-ink-soft">{p.kind === "supply" ? "Insumo" : p.categoryName || "Produto"}</span>
                  </td>
                  <td className={tdClass}>
                    <StockBadge p={p} />
                  </td>
                  <td className={cn(tdClass, "t-data hidden text-[13px] text-ink-soft sm:table-cell")}>{formatQuantity(p.minStock, p.unit)}</td>
                  <td className={cn(tdClass, "pr-5 text-right")} onClick={(e) => e.stopPropagation()}>
                    {canAdjust ? (
                      <Button variant="ghost" size="sm" icon={<PackagePlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setAdjust({ id: p.id, mode: "entry" })}>
                        Entrada
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => setOpenId(p.id)}>
                        Histórico
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>
      )}

      <History product={opened} onClose={() => setOpenId(null)} canAdjust={canAdjust} onAdjust={(mode) => opened && setAdjust({ id: opened.id, mode })} />
      <AdjustModal product={adjusting} mode={adjust?.mode ?? "entry"} onClose={() => setAdjust(null)} />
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
