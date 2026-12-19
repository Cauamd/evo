"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Lock, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useUI } from "@/lib/store/ui";
import { useAuth } from "@/lib/store/auth";
import { cn } from "@/lib/format";
import { Cube, LogoHorizontal } from "@/components/brand/Logo";
import { useActiveBrand, useCompany, useModules, useMyAccess } from "@evo/data";
import { UpgradeCard } from "./UpgradeCard";
import { useNavEntries } from "./useNav";

function Tip({ show, label }: { show: boolean; label: string }) {
  if (!show) return null;
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-[8px] border border-[var(--line)] bg-surface-2 px-2.5 py-1.5 text-[13px] text-lav-clara opacity-0 shadow-[var(--shadow-md)] transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  );
}

/** Logo do negócio (marca própria) ou logo Evo */
function BrandMark({ collapsed }: { collapsed: boolean }) {
  const { logoUrl, name, custom } = useActiveBrand();
  if (!custom || !logoUrl) return collapsed ? <Cube size={32} priority /> : <LogoHorizontal height={30} />;
  return (
    <span className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-[8px] object-cover" />
      {!collapsed && <span className="max-w-[150px] truncate text-[16px] font-medium text-lav-clara">{name || "Meu negócio"}</span>}
    </span>
  );
}

export function SidebarContent({ collapsed, onNavigate, mobile }: { collapsed: boolean; onNavigate?: () => void; mobile?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const toggle = useUI((s) => s.toggleSidebar);
  const logout = useAuth((s) => s.logout);
  const { active: company } = useCompany();
  const modulesState = useModules();
  const access = useMyAccess();
  const loading = modulesState.loading || (company?.role === "staff" && access.isLoading);
  const error = modulesState.error || (company?.role === "staff" && access.isError);
  const refetch = () => {
    modulesState.refetch();
    if (access.isError) void access.refetch();
  };
  const groups = useNavEntries();
  const pillId = mobile ? "nav-pill-mobile" : "nav-pill";

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-[72px] shrink-0 items-center", collapsed ? "justify-center px-0" : "justify-between pl-6 pr-3")}>
        <Link href="/" onClick={onNavigate} aria-label="Ir para o início" className="rounded-ctl p-1">
          <BrandMark collapsed={collapsed} />
        </Link>
        {!collapsed && !mobile && (
          <button
            onClick={toggle}
            aria-label="Recolher menu (atalho [ )"
            title="Recolher menu  ["
            className="inline-flex h-9 w-9 items-center justify-center rounded-ctl text-lav-suave transition-colors hover:bg-surface-2 hover:text-lav-clara"
          >
            <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {collapsed && !mobile && (
        <div className="group relative mb-2 flex justify-center">
          <button
            onClick={toggle}
            aria-label="Expandir menu (atalho [ )"
            className="inline-flex h-9 w-9 items-center justify-center rounded-ctl text-lav-suave transition-colors hover:bg-surface-2 hover:text-lav-clara"
          >
            <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
          <Tip show label="Expandir menu  [" />
        </div>
      )}

      <nav aria-label="Menu principal" className={cn("scroll-thin-dark flex-1 py-2", collapsed ? "overflow-visible px-3" : "overflow-y-auto px-4")}>
        {loading ? (
          <div role="status" aria-label="Carregando menu" className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-ctl bg-surface-1" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className={cn("rounded-ctl border border-erro/30 bg-erro/10 p-3 text-[13px] text-lav-clara", collapsed && "hidden")}>
            Não deu para carregar o menu.{" "}
            <button onClick={refetch} className="underline underline-offset-4">
              Tentar de novo
            </button>
          </div>
        ) : groups.length === 0 ? (
          <p className={cn("px-3 py-2 text-[13px] leading-5 text-lav-suave/80", collapsed && "hidden")}>
            Nenhum módulo ligado.{" "}
            {company?.role === "owner" ? (
              <Link href="/configuracoes" onClick={onNavigate} className="text-lav-clara underline underline-offset-4">
                Ligar módulos
              </Link>
            ) : (
              "Peça ao dono da empresa."
            )}
          </p>
        ) : null}
        {groups.map((g, gi) => (
          <div key={g.section} className={cn(gi > 0 && "mt-4")}>
            {collapsed ? (
              gi > 0 && <div className="mx-auto mb-3 h-px w-8 bg-[var(--line)]" aria-hidden />
            ) : (
              <p id={`nav-sec-${g.section}`} className="t-tag mb-1.5 px-3 uppercase tracking-[0.08em] text-lav-suave/60">
                {g.label}
              </p>
            )}
            <ul className="space-y-1" aria-labelledby={collapsed ? undefined : `nav-sec-${g.section}`} aria-label={collapsed ? g.label : undefined}>
              {g.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <li key={item.href} className="group relative">
                    <Link
                      href={item.href}
                      data-tour={item.tour}
                      aria-current={active ? "page" : undefined}
                      onClick={(e) => {
                        onNavigate?.();
                        if (active) e.preventDefault();
                        else router.prefetch(item.href);
                      }}
                      className={cn(
                        "group relative flex h-11 items-center rounded-ctl text-[15px] transition-colors duration-150 focus-ring-inset",
                        collapsed ? "justify-center" : "gap-3 px-3",
                        active ? "text-lav-clara" : "text-lav-suave hover:bg-surface-1 hover:text-lav-clara",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId={pillId}
                          className="absolute inset-0 rounded-ctl border border-[var(--line)] bg-brand-nav"
                          transition={{ type: "spring", stiffness: 520, damping: 40 }}
                        />
                      )}
                      <motion.span
                        className="relative flex"
                        animate={{ scale: active ? 1.08 : 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      >
                        <Icon className={cn("h-5 w-5", active && "text-brand-on-dark")} strokeWidth={1.75} aria-hidden />
                      </motion.span>
                      {!collapsed && <span className="relative flex-1 truncate">{item.label}</span>}
                      {!collapsed && item.deluxe && !item.locked && (
                        <span className="t-tag relative rounded-[5px] border border-lav-deco/30 px-1 text-[10px] leading-4 text-lav-deco" aria-label="Recurso Deluxe">
                          DLX
                        </span>
                      )}
                      {item.locked && (
                        <Lock
                          className={cn("relative h-3.5 w-3.5 text-lav-suave/70", collapsed && "absolute right-1.5 top-1.5 h-3 w-3")}
                          strokeWidth={1.75}
                          aria-label={`Fora do seu plano (vem no ${item.planName})`}
                        />
                      )}
                    </Link>
                    <Tip show={collapsed} label={item.locked ? `${item.label} · plano ${item.planName}` : item.label} />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("shrink-0 space-y-2 pb-5 pt-3", collapsed ? "px-3" : "px-4")}>
        {company?.role !== "staff" && <UpgradeCard collapsed={collapsed} onNavigate={onNavigate} />}
        <div className="group relative">
          <button
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            className={cn(
              "flex h-11 w-full items-center rounded-ctl text-[15px] text-lav-suave transition-colors hover:bg-surface-1 hover:text-lav-clara",
              collapsed ? "justify-center" : "gap-3 px-3",
            )}
            aria-label="Sair da conta"
          >
            <LogOut className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            {!collapsed && <span>Sair</span>}
          </button>
          <Tip show={collapsed} label="Sair" />
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const collapsed = useUI((s) => s.sidebarCollapsed);
  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 84 : 272 }}
      transition={{ type: "spring", stiffness: 320, damping: 34 }}
      className="no-print sticky top-0 hidden h-dvh shrink-0 overflow-visible lg:block"
      aria-label="Barra lateral"
    >
      <SidebarContent collapsed={collapsed} />
    </motion.aside>
  );
}
