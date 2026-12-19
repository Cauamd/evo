"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type KeyboardCoordinateGetter,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Clock, GripVertical, MapPin, Phone, Plus } from "lucide-react";
import { toast } from "sonner";
import { mascararTelefone, profitOf, type FunnelStage } from "@evo/core";
import { useCustomerCosts, useCustomerStats, useCustomers, useModules, usePermissions, useSetCustomerStage, type Customer } from "@evo/data";
import { brl, cn, daysBetween } from "@/lib/format";
import { STAGE_COLUMNS as STAGES, stageLabel } from "@/lib/stages";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { CustomerForm } from "@/components/features/customers/CustomerForm";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { FilterChips, SearchInput, matches } from "@/components/ui/Table";
import { ProfitLine } from "@/components/ui/Profit";
import { confetti } from "@/components/ui/Confetti";

/** Teclado: setas pulam direto para a coluna vizinha */
const columnJump: KeyboardCoordinateGetter = (event, { context: { droppableRects, collisionRect } }) => {
  if (!collisionRect) return undefined;
  const rects = STAGES.map((st) => droppableRects.get(st.id)).filter((r): r is NonNullable<typeof r> => !!r);
  if (!rects.length) return undefined;
  const cx = collisionRect.left + collisionRect.width / 2;
  let idx = rects.findIndex((r) => cx >= r.left && cx <= r.left + r.width);
  if (idx < 0) idx = 0;
  let next = idx;
  if (event.code === "ArrowRight" || event.code === "ArrowDown") next = Math.min(rects.length - 1, idx + 1);
  else if (event.code === "ArrowLeft" || event.code === "ArrowUp") next = Math.max(0, idx - 1);
  else return undefined;
  event.preventDefault();
  const r = rects[next];
  return { x: r.left + r.width / 2 - collisionRect.width / 2, y: r.top + 12 };
};

const stageName = (id: unknown) => STAGES.find((s) => s.id === id)?.label ?? "";

function CardBody({ c, total, lifted }: { c: Customer; total: number | null; lifted?: boolean }) {
  const days = daysBetween(c.stageSince, new Date());
  const { can } = usePermissions();
  const { data: costs } = useCustomerCosts(total != null && can("see_costs"));
  const profit = total && costs?.has(c.id) ? profitOf(total, costs.get(c.id)!) : null;
  const stale = c.stage === "talking" && days >= 5;
  return (
    <div
      className={cn(
        "rounded-[16px] border bg-white p-3.5 transition-[box-shadow,border-color]",
        lifted ? "rotate-[1.5deg] border-lav-deco shadow-[var(--shadow-soft-lg)]" : "border-[var(--line-light)] shadow-[var(--shadow-soft-sm)] hover:border-[var(--line-light-hover)]",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link href={`/clientes/${c.id}`} className="min-w-0 rounded-[6px] text-[15px] font-medium leading-5 text-ink hover:underline">
          {c.name}
        </Link>
        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft/60" strokeWidth={1.75} aria-hidden />
      </div>
      <div className="mt-2 space-y-1 text-[13px] text-ink-soft">
        {c.phone && (
          <p className="t-data flex items-center gap-1.5 text-[12px]">
            <Phone className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden /> {mascararTelefone(c.phone)}
          </p>
        )}
        {c.address.city && (
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden /> {c.address.city}
          </p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--line-light)] pt-2.5">
        <span className="flex min-w-0 flex-col">
          <span className="t-data text-[13px] text-ink">{total == null ? "" : brl(total)}</span>
          {profit && <ProfitLine profit={profit.profitCents / 100} percent={profit.percent} className="text-[11px]" />}
        </span>
        <span className={cn("t-caption inline-flex items-center gap-1", stale ? "text-aviso-ink" : "text-ink-soft")}>
          <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
          {days === 0 ? "hoje" : `${days} d`}
        </span>
      </div>
    </div>
  );
}

function DraggableCard({ c, total, onMove }: { c: Customer; total: number | null; onMove: (c: Customer, to: FunnelStage) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: c.id,
    data: { stage: c.stage },
  });
  return (
    <motion.li
      layout
      layoutId={`card-${c.id}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: isDragging ? 0.35 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
    >
      <div
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        aria-roledescription="cartão arrastável"
        aria-label={`${c.name}, etapa ${stageLabel(c.stage)}. Espaço para pegar, setas para mover.`}
        className="cursor-grab touch-manipulation rounded-[16px] active:cursor-grabbing"
      >
        <CardBody c={c} total={total} />
      </div>
      <label className="mt-1.5 flex items-center justify-end gap-1.5 text-[12px] text-ink-soft">
        <span className="sr-only">Mover {c.name} para</span>
        <span aria-hidden>Mover para</span>
        <select
          value={c.stage}
          onChange={(e) => onMove(c, e.target.value as FunnelStage)}
          className="h-7 rounded-[8px] border border-[var(--line-light)] bg-white px-1.5 text-[12px] text-ink hover:border-[var(--line-light-hover)]"
        >
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    </motion.li>
  );
}

function Column({ stage, items, totals, onMove }: { stage: (typeof STAGES)[number]; items: Customer[]; totals: Map<string, number> | null; onMove: (c: Customer, to: FunnelStage) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <section aria-label={`Coluna ${stage.label}`} className="flex min-w-[280px] flex-1 flex-col">
      <div className="overflow-hidden rounded-t-card border border-b-0 border-[var(--line-light)] bg-white">
        <div className="h-1" style={{ background: stage.color }} />
        <div className="flex items-start justify-between gap-2 px-4 py-3">
          <div>
            <h2 className="t-h6 text-ink">{stage.label}</h2>
            <p className="t-caption text-ink-soft">{stage.description}</p>
          </div>
          <motion.span key={items.length} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="t-data inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-lav-clara px-2 text-[13px] text-ink">
            {items.length}
          </motion.span>
        </div>
      </div>
      <div ref={setNodeRef} className={cn("flex-1 rounded-b-card border border-t-0 p-3 transition-colors duration-150", isOver ? "border-lav-deco bg-lav-deco/[0.14]" : "border-[var(--line-light)] bg-white/50")}>
        <ul className="min-h-[200px] space-y-3">
          <AnimatePresence initial={false}>
            {items.map((c) => (
              <DraggableCard key={c.id} c={c} total={totals ? (totals.get(c.id) ?? 0) : null} onMove={onMove} />
            ))}
          </AnimatePresence>
          {items.length === 0 && <li className="flex h-[160px] items-center justify-center rounded-[16px] border border-dashed border-indigo/20 px-4 text-center text-[13px] text-ink-soft">Arraste um cliente para cá</li>}
        </ul>
      </div>
    </section>
  );
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Pegou o cartão. Use as setas para escolher a coluna e espaço para soltar.${active ? "" : ""}`,
  onDragOver: ({ over }) => (over ? `Sobre a coluna ${stageName(over.id)}.` : "Fora das colunas."),
  onDragEnd: ({ over }) => (over ? `Cartão solto em ${stageName(over.id)}.` : "Cartão solto fora das colunas. Nada mudou."),
  onDragCancel: () => "Movimento cancelado.",
};

export default function FunnelPage() {
  const router = useRouter();
  const { data: all = [], isLoading, isError, refetch } = useCustomers();
  const { has } = useModules();
  const history = has("customer_history") && has("sales");
  const stats = useCustomerStats();
  const setStage = useSetCustomerStage();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"todos" | "parados" | "compraram">("todos");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [quick, setQuick] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnJump }),
  );

  const customers = useMemo(() => all.filter((c) => c.active), [all]);
  const totals = useMemo(() => {
    if (!history || !stats.data) return null;
    const m = new Map<string, number>();
    for (const [id, st] of stats.data) m.set(id, st.totalCents);
    return m;
  }, [history, stats.data]);

  const visible = useMemo(
    () =>
      customers
        .filter((c) => matches(q, c.name, c.phone ?? "", mascararTelefone(c.phone ?? ""), c.address.city ?? ""))
        .filter((c) => (filter === "parados" ? daysBetween(c.stageSince, new Date()) >= 5 && c.stage !== "done" : filter === "compraram" ? (totals?.get(c.id) ?? 0) > 0 : true))
        .sort((a, b) => b.stageSince.localeCompare(a.stageSince)),
    [customers, q, filter, totals],
  );

  const persist = async (id: string, to: FunnelStage) => {
    try {
      await setStage.mutateAsync({ id, stage: to });
      return true;
    } catch (e) {
      toast.error(errorText(e));
      return false;
    }
  };

  const move = async (c: Customer, to: FunnelStage, point?: { x: number; y: number }) => {
    if (c.stage === to) return;
    const from = c.stage;
    if (!(await persist(c.id, to))) return;
    if (to === "done") {
      confetti(point?.x, point?.y);
      toast.success("Cliente finalizado. Que tal registrar a venda?", {
        description: `${c.name} · para voltar, use “Mover para”.`,
        action: has("sales")
          ? {
              label: "Registrar venda",
              onClick: () => router.push(`/vendas?nova=1&cliente=${c.id}`),
            }
          : undefined,
      });
    } else {
      toast(`${c.name} foi para ${stageLabel(to)}`, {
        action: { label: "Desfazer", onClick: () => void persist(c.id, from) },
      });
    }
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const c = customers.find((x) => x.id === e.active.id);
    if (!c || !e.over) return;
    const rect = e.active.rect.current.translated;
    void move(c, e.over.id as FunnelStage, rect ? { x: rect.left + rect.width / 2, y: rect.top + 20 } : undefined);
  };

  if (isLoading) return <PageSkeleton variant="grid" />;
  if (isError) return <LoadError message="Não deu para carregar o funil." onRetry={() => void refetch()} />;
  const active = customers.find((c) => c.id === activeId);

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag n={2}>Funil</SectionTag>}
        first="Funil de clientes."
        second="Veja quem está conversando e quem já fechou."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => setQuick(true)}>
            Novo cliente
          </Button>
        }
      />

      <Card className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, telefone ou cidade" />
        <FilterChips
          label="Filtrar cartões"
          value={filter}
          onChange={setFilter}
          items={[{ value: "todos", label: "Todos" }, { value: "parados", label: "Parados há 5+ dias" }, ...(totals ? [{ value: "compraram" as const, label: "Já compraram" }] : [])]}
        />
      </Card>

      {customers.length === 0 ? (
        <Card>
          <EmptyState
            illustration="people"
            title="Seu funil está vazio"
            description="Cadastre um cliente e acompanhe a conversa até a venda."
            action={
              <Button variant="secondary" onClick={() => setQuick(true)}>
                Cadastrar cliente
              </Button>
            }
          />
        </Card>
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable: "Para pegar um cartão, aperte espaço ou Enter. Use as setas para mudar de coluna e espaço para soltar. Esc cancela.",
            },
          }}
        >
          <div className="scroll-thin relative -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {STAGES.map((s) => (
              <Column key={s.id} stage={s} items={visible.filter((c) => c.stage === s.id)} totals={totals} onMove={(c, to) => void move(c, to)} />
            ))}
          </div>
          <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }}>
            {active ? (
              <div className="scale-[1.03]">
                <CardBody c={active} total={totals ? (totals.get(active.id) ?? 0) : null} lifted />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <CustomerForm open={quick} onClose={() => setQuick(false)} quick />
    </div>
  );
}
