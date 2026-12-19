"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, ArchiveRestore, ClipboardList, FileSpreadsheet, Layers, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PRODUCT_KINDS, formatQuantity, stockStatus, variantLabel, type ProductKind, profitOf } from "@evo/core";
import { useDeleteProduct, useModules, usePermissions, useProducts, useRecipes, useSetProductActive, type Product } from "@evo/data";
import { useUI } from "@/lib/store/ui";
import { useQueryParam } from "@/lib/useQuery";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Badge, Callout, Card, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { ProductForm } from "@/components/features/products/ProductForm";
import { StockBadge } from "@/components/features/products/StockBadge";
import { VariationsModal } from "@/components/features/products/VariationsModal";
import { RecipeModal } from "@/components/features/products/RecipeModal";
import { Checkbox, Select } from "@/components/ui/Field";
import { ProfitCell, ProfitLine } from "@/components/ui/Profit";
import { LoadError, errorText } from "@/components/ui/LoadError";

type Filter = "todos" | "baixo" | "sem";

const isLow = (p: Product) => p.trackStock && stockStatus(p.stock, p.minStock) === "low";
const isOut = (p: Product) => p.trackStock && stockStatus(p.stock, p.minStock) === "out";

function ProductsInner() {
  const router = useRouter();
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const { has } = useModules();
  const { can, isOwner } = usePermissions();
  const seeCost = can("see_costs");
  const canEdit = can("edit_products");
  const setActive = useSetProductActive();
  const del = useDeleteProduct();
  const [novo, clearNovo] = useQueryParam("novo");
  const [qParam] = useQueryParam("q");
  const [filtroParam] = useQueryParam("filtro");
  const [kind, setKind] = useState<ProductKind>("product");
  const [q, setQ] = useState(qParam ?? "");
  const [filter, setFilter] = useState<Filter>(filtroParam === "baixo" || filtroParam === "sem" ? filtroParam : "todos");
  const [cat, setCat] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [variationsOf, setVariationsOf] = useState<Product | null>(null);
  const [recipeOf, setRecipeOf] = useState<Product | null>(null);
  const { data: recipes } = useRecipes();

  useEffect(() => {
    if (filtroParam === "baixo" || filtroParam === "sem") setFilter(filtroParam);
  }, [filtroParam]);
  useEffect(() => {
    if (novo && canEdit) {
      setEditing(null);
      setFormOpen(true);
      clearNovo();
    }
  }, [novo, clearNovo, canEdit]);

  const ofKind = useMemo(() => products.filter((p) => p.kind === kind && (showInactive || p.active)), [products, kind, showInactive]);
  const catOptions = useMemo(() => [...new Set(ofKind.map((p) => p.categoryName).filter(Boolean))].sort(), [ofKind]);
  const counts = useMemo(
    () => ({
      todos: ofKind.length,
      baixo: ofKind.filter(isLow).length,
      sem: ofKind.filter(isOut).length,
    }),
    [ofKind],
  );
  const filtered = useMemo(
    () => ofKind.filter((p) => matches(q, p.name, p.categoryName, p.sku ?? "") && (!cat || p.categoryName === cat) && (filter === "todos" || (filter === "baixo" ? isLow(p) : isOut(p)))),
    [ofKind, q, filter, cat],
  );
  const { sorted, key, dir, toggle } = useSort(filtered, "name", {
    name: (p) => p.name,
    cost: (p) => p.costCents ?? 0,
    price: (p) => p.priceCents,
    profit: (p) => p.priceCents - (p.costCents ?? 0),
    stock: (p) => p.stock,
  });

  const dismissed = useUI((s) => s.dismissedTips);
  const dismissTip = useUI((s) => s.dismissTip);
  const lowest = products.filter((p) => p.active && isLow(p)).sort((a, b) => a.stock - b.stock)[0];
  const tipId = lowest ? `prod-low-${lowest.id}-${lowest.stock}` : "";

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message="Não deu para carregar os produtos." onRetry={() => void refetch()} />;

  const toggleActive = async (p: Product) => {
    try {
      await setActive.mutateAsync({ id: p.id, active: !p.active });
      toast.success(p.active ? "Inativado" : "Reativado", {
        description: p.active ? `${p.name} sai das vendas, mas o histórico fica.` : p.name,
      });
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const remove = async (p: Product) => {
    try {
      await del.mutateAsync(p.id);
      toast.success("Excluído", { description: p.name });
    } catch (e) {
      toast.error(errorText(e), {
        action: p.active ? { label: "Inativar", onClick: () => void toggleActive(p) } : undefined,
      });
    }
  };
  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const actions = (p: Product) =>
    canEdit ? (
      <div className="flex justify-end gap-1">
        {p.kind === "product" && !p.parentId && (
          <Button variant="ghost" size="icon-sm" aria-label={`Variações de ${p.name}`} onClick={() => setVariationsOf(p)}>
            <Layers className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        )}
        {p.kind !== "supply" && (
          <Button variant="ghost" size="icon-sm" aria-label={`Ficha técnica de ${p.name}`} onClick={() => setRecipeOf(p)}>
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${p.name}`} onClick={() => (setEditing(p), setFormOpen(true))}>
          <Pencil className="h-4 w-4" strokeWidth={1.75} />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={p.active ? `Inativar ${p.name}` : `Reativar ${p.name}`} onClick={() => void toggleActive(p)}>
          {p.active ? <Archive className="h-4 w-4" strokeWidth={1.75} /> : <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} />}
        </Button>
        {isOwner && (
          <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${p.name}`} onClick={() => setToDelete(p)} className="hover:text-erro-ink">
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        )}
      </div>
    ) : null;

  const nVariacoes = (p: Product) => products.filter((x) => x.parentId === p.id && x.active).length;
  const subtitulo = (p: Product) => {
    if (p.parentId) return `variação ${variantLabel(p.variant)}`.trim();
    const n = nVariacoes(p);
    if (n) return `${n} ${n === 1 ? "variação" : "variações"}`;
    return recipes?.has(p.id) ? "com ficha técnica" : "";
  };

  const kindInfo = PRODUCT_KINDS.find((k) => k.value === kind)!;
  const showStock = kind !== "service";
  const showPrice = kind !== "supply";

  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }} className="space-y-5">
      <PageHeader
        tag={<SectionTag n={6}>Produtos</SectionTag>}
        first="Meus produtos."
        second="Preço e estoque sempre em dia."
        actions={
          canEdit && (
            <div className="flex flex-wrap gap-2 lg:flex-nowrap">
              <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/importar?tipo=produtos")}>
                Importar planilha
              </Button>
              <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={openNew}>
                Novo cadastro
              </Button>
            </div>
          )
        }
      />

      <Tabs id="produtos-tipo" value={kind} onChange={(v) => (setKind(v), setCat(""), setFilter("todos"))} items={PRODUCT_KINDS.map((k) => ({ value: k.value, label: k.plural }))} />

      <AnimatePresence>
        {lowest && has("purchases") && seeCost && !dismissed.includes(tipId) && (
          <Callout
            tone="info"
            title={`Faltam ${formatQuantity(lowest.stock, lowest.unit)} de ${lowest.name}.`}
            onDismiss={() => dismissTip(tipId)}
            action={
              <Button size="sm" variant="secondary" href="/compras?nova=1">
                Registrar compra
              </Button>
            }
          >
            Quer registrar uma compra para repor antes que acabe?
          </Callout>
        )}
      </AnimatePresence>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, código ou categoria" />
            {catOptions.length > 0 && (
              <div className="sm:w-[220px]">
                <Select aria-label="Filtrar por categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
                  <option value="">Todas as categorias</option>
                  {catOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {showStock && (
              <FilterChips
                label="Filtrar por estoque"
                value={filter}
                onChange={setFilter}
                items={[
                  { value: "todos", label: "Todos", count: counts.todos },
                  { value: "baixo", label: "Está acabando", count: counts.baixo },
                  { value: "sem", label: "Sem estoque", count: counts.sem },
                ]}
              />
            )}
            <Checkbox checked={showInactive} onChange={setShowInactive} label="Mostrar inativos" />
          </div>
        </div>

        {ofKind.length === 0 ? (
          <EmptyState
            illustration="box"
            title={`Nenhum ${kindInfo.label.toLowerCase()} ainda`}
            description={
              kind === "supply"
                ? "Insumo é o que você usa para produzir (tinta, embalagem). Não aparece na venda."
                : kind === "service"
                  ? "Serviço entra na venda, mas não tem estoque."
                  : "Cadastre o primeiro em 20 segundos: nome, preço e quanto tem em estoque."
            }
            action={
              canEdit && (
                <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={openNew}>
                  Cadastrar {kindInfo.label.toLowerCase()}
                </Button>
              )
            }
          />
        ) : sorted.length === 0 ? (
          <EmptyState
            illustration="search"
            title="Nada encontrado"
            description="Tente outro nome ou limpe os filtros."
            action={
              <Button variant="secondary" onClick={() => (setQ(""), setFilter("todos"), setCat(""))}>
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <TableShell minWidth={820}>
                <thead>
                  <tr>
                    <SortHeader label="Nome" active={key === "name"} dir={dir} onClick={() => toggle("name")} className="pl-5" />
                    {seeCost && <SortHeader label="Custo" active={key === "cost"} dir={dir} onClick={() => toggle("cost")} align="right" />}
                    {showPrice && <SortHeader label="Valor unitário" active={key === "price"} dir={dir} onClick={() => toggle("price")} align="right" />}
                    {seeCost && showPrice && <SortHeader label="Lucro" active={key === "profit"} dir={dir} onClick={() => toggle("profit")} align="right" />}
                    {showStock && <SortHeader label="Estoque" active={key === "stock"} dir={dir} onClick={() => toggle("stock")} />}
                    <Th align="right" className="pr-5">
                      <span className="sr-only">Ações</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {sorted.map((p) => {
                      const pr = profitOf(p.priceCents, p.costCents ?? 0);
                      return (
                        <motion.tr key={p.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -12 }} className={cn(trClass, !p.active && "opacity-60")}>
                          <td className={cn(tdClass, "pl-5")}>
                            <div className="flex items-center gap-3">
                              {p.photoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={p.photoUrl} alt="" className="h-9 w-9 shrink-0 rounded-ctl object-cover" />
                              ) : (
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
                                  <Package className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                                </span>
                              )}
                              <span className="min-w-0">
                                <span className="block truncate text-ink">
                                  {p.name} {!p.active && <Badge tone="neutral">Inativo</Badge>}
                                </span>
                                <span className="t-caption block text-ink-soft">{[p.categoryName, p.sku, subtitulo(p)].filter(Boolean).join(" · ") || "Sem categoria"}</span>
                              </span>
                            </div>
                          </td>
                          {seeCost && <td className={cn(tdClass, "t-data text-right text-[13px] text-ink-soft")}>{brl(p.costCents ?? 0)}</td>}
                          {showPrice && <td className={cn(tdClass, "t-data text-right text-[13px] text-ink")}>{brl(p.priceCents)}</td>}
                          {seeCost && showPrice && (
                            <td className={cn(tdClass, "text-right text-[13px]")}>
                              <ProfitCell profit={pr.profitCents / 100} percent={pr.percent} />
                            </td>
                          )}
                          {showStock && (
                            <td className={tdClass}>
                              {has("stock") && p.trackStock ? (
                                <Link href={`/estoque?produto=${p.id}`} className="rounded-ctl hover:underline">
                                  <StockBadge p={p} />
                                </Link>
                              ) : (
                                <StockBadge p={p} />
                              )}
                            </td>
                          )}
                          <td className={cn(tdClass, "pr-5")}>{actions(p)}</td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </TableShell>
            </div>
            <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)] md:hidden">
              {sorted.map((p) => {
                const pr = profitOf(p.priceCents, p.costCents ?? 0);
                return (
                  <li key={p.id} className={cn("px-4 py-3.5", !p.active && "opacity-60")}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-ink">{p.name}</p>
                        <p className="t-caption text-ink-soft">
                          {p.categoryName || "Sem categoria"}
                          {seeCost && (
                            <>
                              {" "}
                              · custo <span className="t-data">{brl(p.costCents ?? 0)}</span>
                            </>
                          )}
                          {showPrice && (
                            <>
                              {" "}
                              · venda <span className="t-data">{brl(p.priceCents)}</span>
                            </>
                          )}
                        </p>
                        {seeCost && showPrice && <ProfitLine profit={pr.profitCents / 100} percent={pr.percent} label="Lucro/un." className="text-[12px]" />}
                      </div>
                      {actions(p)}
                    </div>
                    {showStock && (
                      <div className="mt-2">
                        <StockBadge p={p} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <VariationsModal open={!!variationsOf} onClose={() => setVariationsOf(null)} parent={variationsOf} />
      <RecipeModal open={!!recipeOf} onClose={() => setRecipeOf(null)} product={recipeOf} />
      <ProductForm open={formOpen} onClose={() => setFormOpen(false)} product={editing} defaultKind={kind} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && void remove(toDelete)}
        title={`Excluir ${toDelete?.name ?? "item"}?`}
        description="Só dá para excluir o que nunca foi vendido nem movimentado."
        impact="Se já tiver vendas ou movimentos de estoque, inative: ele some das vendas e o histórico fica."
        confirmLabel="Excluir"
      />
    </motion.div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductsInner />
    </Suspense>
  );
}
