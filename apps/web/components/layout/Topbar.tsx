"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Building2, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Crown, LogOut, Menu, Plus, Search, Settings, CheckCircle2, AlertTriangle, Info, X, Palette } from "lucide-react";
import { Popover } from "@/components/ui/Popover";
import { Avatar } from "@/components/ui/primitives";
import { useCommand } from "./CommandMenu";
import { usePeriod } from "@/lib/insights";
import { toast } from "sonner";
import { notificationHref } from "@evo/core";
import { useCompany, useDismissNotifications, useMarkNotificationsRead, useNotifications, useRestoreNotifications, useSetMyUnit, useSubscription, useUnitScope } from "@evo/data";
import { useAuth } from "@/lib/store/auth";
import { PLAN_LABEL } from "@evo/core";
import { MONTHS, MONTHS_SHORT, capitalize, cn } from "@/lib/format";

const iconBtn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-surface-1 px-3 text-lav-suave transition-colors hover:border-[var(--line-hover)] hover:text-lav-clara";

function PeriodPicker() {
  const { month, year, setPeriod } = usePeriod();
  const today = new Date();
  return (
    <Popover
      label="Escolher mês e ano"
      triggerClassName={cn(iconBtn, "px-4")}
      trigger={
        <>
          <CalendarDays className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
          <span className="t-data text-[13px] text-lav-clara">
            {capitalize(MONTHS_SHORT[month])} {year}
          </span>
          <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </>
      }
    >
      {(close) => (
        <div className="w-[280px] p-3">
          <div className="mb-2 flex items-center justify-between">
            <button onClick={() => setPeriod(month, year - 1)} aria-label="Ano anterior" className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-lav-suave hover:bg-surface-2">
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="t-data text-[14px]">{year}</span>
            <button
              onClick={() => setPeriod(month, year + 1)}
              disabled={year >= today.getFullYear()}
              aria-label="Próximo ano"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-lav-suave hover:bg-surface-2 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map((m, i) => {
              const future = year > today.getFullYear() || (year === today.getFullYear() && i > today.getMonth());
              const active = i === month;
              return (
                <button
                  key={m}
                  disabled={future}
                  onClick={() => {
                    setPeriod(i, year);
                    close();
                  }}
                  aria-pressed={active}
                  className={cn(
                    "h-9 rounded-[8px] text-[13px] capitalize transition-colors disabled:opacity-30",
                    active ? "bg-lav-clara font-medium text-ink" : "text-lav-suave hover:bg-surface-2 hover:text-lav-clara",
                  )}
                >
                  {MONTHS_SHORT[i]}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => {
              setPeriod(today.getMonth(), today.getFullYear());
              close();
            }}
            className="mt-2 h-9 w-full rounded-[8px] text-[13px] text-lav-deco hover:bg-surface-2"
          >
            Voltar para este mês
          </button>
        </div>
      )}
    </Popover>
  );
}

function Notifications() {
  const { data: all = [] } = useNotifications();
  const markRead = useMarkNotificationsRead();
  const dismiss = useDismissNotifications();
  const restore = useRestoreNotifications();
  const apagar = (ids?: string[]) => {
    const alvo = ids ?? all.map((n) => n.id);
    if (!alvo.length) return;
    dismiss.mutate(ids, {
      onSuccess: () => toast(alvo.length === 1 ? "Aviso excluído" : "Avisos excluídos", { action: { label: "Desfazer", onClick: () => restore.mutate(alvo) } }),
    });
  };
  const unread = all.filter((n) => !n.read);
  return (
    <Popover
      label={`Avisos${unread.length ? `: ${unread.length} novos` : ""}`}
      triggerClassName={cn(iconBtn, "relative w-11 px-0")}
      trigger={
        <>
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
          {unread.length > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-erro ring-2 ring-surface-1" aria-hidden />}
        </>
      }
    >
      {(close) => (
        <div className="w-[min(360px,calc(100vw-32px))]">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <p className="t-h6">
              Avisos <span className="t-tag ml-1 text-lav-suave">{unread.length}</span>
            </p>
            {all.length > 0 && (
              <button type="button" onClick={() => apagar()} className="rounded-[8px] px-2 py-1 text-[13px] text-lav-deco transition-colors hover:bg-surface-2 hover:text-lav-clara">
                Limpar tudo
              </button>
            )}
            {unread.length > 0 && (
              <button type="button" onClick={() => markRead.mutate(undefined)} className="rounded-[8px] px-2 py-1 text-[13px] text-lav-deco transition-colors hover:bg-surface-2 hover:text-lav-clara">
                Marcar como lidos
              </button>
            )}
          </div>
          <ul className="scroll-thin-dark max-h-[360px] overflow-y-auto p-2">
            {all.length === 0 && (
              <li className="flex flex-col items-center gap-2 px-4 py-8 text-center text-[14px] text-lav-suave">
                <CheckCircle2 className="h-6 w-6 text-sucesso" strokeWidth={1.75} aria-hidden />
                Tudo em dia por aqui.
              </li>
            )}
            {all.map((n) => {
              const Icon = n.kind === "stock_low" ? AlertTriangle : Info;
              return (
                <li key={n.id} className="group relative">
                  <Link
                    href={notificationHref(n)}
                    onClick={() => {
                      if (!n.read) markRead.mutate([n.id]);
                      close();
                    }}
                    className={cn("flex gap-3 rounded-[10px] px-3 py-2.5 transition-colors hover:bg-surface-2", n.read && "opacity-60")}
                  >
                    <Icon className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", n.kind === "stock_low" ? "text-aviso" : "text-info")} strokeWidth={1.75} aria-hidden />
                    <span className="block min-w-0 flex-1 pr-6 text-[14px] leading-5 text-lav-clara">{n.title}</span>
                  </Link>
                  <button type="button" aria-label="Excluir aviso" onClick={() => apagar([n.id])} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-lav-suave transition-colors hover:bg-surface-2 hover:text-lav-clara">
                    <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Popover>
  );
}

function UserMenu() {
  const session = useAuth((s) => s.session);
  const logout = useAuth((s) => s.logout);
  const { data: sub } = useSubscription();
  const planoTexto = !sub ? "" : sub.state === "trial" ? `Teste grátis${sub.daysLeft !== null ? ` · ${Math.max(0, sub.daysLeft)} dia${sub.daysLeft === 1 ? "" : "s"}` : ""}` : `Plano ${PLAN_LABEL[sub.plan]}`;
  const router = useRouter();
  const { companies, active, setActive } = useCompany();
  if (!session) return null;
  return (
    <Popover
      label="Menu da conta"
      triggerClassName="flex items-center gap-3 rounded-full py-1 pl-1 pr-2 text-left transition-colors hover:bg-surface-1"
      trigger={
        <>
          <span data-tour="nav-perfil" className="flex">
            <Avatar name={session.name} size={40} />
          </span>
          <span className="hidden min-w-0 xl:block">
            <span className="block max-w-[160px] truncate text-[14px] font-semibold leading-5 text-lav-clara">{session.name}</span>
            <span className="block max-w-[160px] truncate text-[12px] leading-4 text-lav-suave/80">{planoTexto}</span>
          </span>
          <ChevronDown className="hidden h-4 w-4 text-lav-suave xl:block" strokeWidth={1.75} aria-hidden />
        </>
      }
    >
      {(close) => (
        <div className="w-[260px] p-2">
          <div className="px-3 py-2.5">
            <p className="truncate text-[14px] font-semibold">{session.name}</p>
            <p className="truncate text-[13px] text-lav-suave/80">{active?.name ?? session.business}</p>
            <p className="t-data mt-1 truncate text-[12px] text-lav-suave/60">{session.email}</p>
          </div>
          <div className="my-1 h-px bg-[var(--line)]" />
          <p className="t-tag px-3 pb-1 pt-2 text-lav-suave/60">Suas empresas</p>
          <ul className="max-h-[200px] overflow-y-auto" aria-label="Trocar de empresa">
            {companies.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => {
                    if (c.id !== active?.id) {
                      setActive(c.id);
                      toast.success(`Agora você está em ${c.name}`);
                    }
                    close();
                  }}
                  aria-current={c.id === active?.id}
                  className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-[14px] text-lav-suave hover:bg-surface-2 hover:text-lav-clara"
                >
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  {c.id === active?.id && <Check className="h-4 w-4 shrink-0 text-sucesso" strokeWidth={2} aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
          <Link href="/empresa" onClick={close} className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave hover:bg-surface-2 hover:text-lav-clara">
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Nova empresa ou convites
          </Link>
          <div className="my-1 h-px bg-[var(--line)]" />
          <Link href="/perfil" onClick={close} className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave hover:bg-surface-2 hover:text-lav-clara">
            <Palette className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Perfil e marca
          </Link>
          <Link href="/configuracoes" onClick={close} className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave hover:bg-surface-2 hover:text-lav-clara">
            <Settings className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Configurações
          </Link>
          <Link href="/planos" onClick={close} className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave hover:bg-surface-2 hover:text-lav-clara">
            <Crown className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Planos
          </Link>
          <button
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave hover:bg-surface-2 hover:text-lav-clara"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden /> Sair
          </button>
        </div>
      )}
    </Popover>
  );
}

/** Seletor de unidade (F4 T4): Todas / Unidade 1 / Unidade 2. Filtra vendas, estoque e caixa; o que for registrado vai para a escolhida. */
function UnitSwitcher() {
  const scope = useUnitScope();
  const trocar = useSetMyUnit();
  if (!scope.multi) return null;
  const label = scope.unit?.name ?? "Todas as unidades";
  const opts: { id: string | null; name: string }[] = [{ id: null, name: "Todas as unidades" }, ...scope.units.map((u) => ({ id: u.id, name: u.name }))];
  return (
    <Popover
      label={`Unidade: ${label}`}
      triggerClassName={cn(iconBtn, "px-4")}
      trigger={
        <>
          <Building2 className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
          <span className="hidden max-w-[140px] truncate text-[13px] text-lav-clara md:inline">{label}</span>
          <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </>
      }
    >
      {(close) => (
        <ul className="w-[240px] p-2" role="listbox" aria-label="Escolher unidade">
          {opts.map((u) => (
            <li key={u.id ?? "todas"}>
              <button
                role="option"
                aria-selected={scope.unitId === u.id}
                onClick={() => {
                  trocar.mutate(u.id, { onError: (e) => toast.error(e.message) });
                  close();
                }}
                className={cn("flex w-full items-center rounded-[10px] px-3 py-2.5 text-left text-[14px]", scope.unitId === u.id ? "bg-lav-clara font-medium text-ink" : "text-lav-suave hover:bg-surface-2 hover:text-lav-clara")}
              >
                {u.name}
              </button>
            </li>
          ))}
          <li className="t-caption px-3 pb-1 pt-2 text-lav-suave/80">Em “Todas”, o que você registrar vai para a unidade principal.</li>
        </ul>
      )}
    </Popover>
  );
}

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const setCmd = useCommand((s) => s.setOpen);
  return (
    <header className="no-print flex h-[72px] shrink-0 items-center gap-3 px-4 sm:px-6 lg:px-2 lg:pr-6">
      <button onClick={onOpenMenu} aria-label="Abrir menu" className={cn(iconBtn, "w-11 px-0 lg:hidden")}>
        <Menu className="h-5 w-5" strokeWidth={1.75} />
      </button>
      <button
        onClick={() => setCmd(true)}
        data-tour="search"
        aria-label="Buscar (Ctrl K)"
        className="group flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full border border-[var(--line)] bg-surface-1 px-4 text-left text-lav-suave/70 transition-colors hover:border-[var(--line-hover)] sm:max-w-[420px]"
      >
        <Search className="h-[18px] w-[18px] shrink-0 text-lav-suave" strokeWidth={1.75} aria-hidden />
        <span className="truncate text-[14px]">Buscar clientes, produtos, páginas…</span>
        <kbd className="t-tag ml-auto hidden rounded-[6px] border border-[var(--line)] px-1.5 py-0.5 text-lav-suave sm:inline">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <UnitSwitcher />
        <div className="hidden sm:block" data-tour="period">
          <PeriodPicker />
        </div>
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}

export { PeriodPicker };
