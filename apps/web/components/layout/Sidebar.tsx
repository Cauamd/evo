"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV } from "@/lib/nav";
import { useUI } from "@/lib/store/ui";
import { useAuth } from "@/lib/store/auth";
import { cn } from "@/lib/format";
import { Cube, LogoHorizontal } from "@/components/brand/Logo";
import { vocabLabel } from "@evo/core";
import { useCompany, useModules, useVocab } from "@evo/data";
import { UpgradeCard } from "./UpgradeCard";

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

export function SidebarContent({ collapsed, onNavigate, mobile }: { collapsed: boolean; onNavigate?: () => void; mobile?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const toggle = useUI((s) => s.toggleSidebar);
  const logout = useAuth((s) => s.logout);
  const { active: company } = useCompany();
  const { modules, loading, error, refetch } = useModules();
  const vocab = useVocab();
  const items = NAV.filter((n) => modules.includes(n.module)).map((n) => ({ ...n, label: vocabLabel(n.label, vocab) }));
  const pillId = mobile ? "nav-pill-mobile" : "nav-pill";

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-[72px] shrink-0 items-center", collapsed ? "justify-center px-0" : "justify-between pl-6 pr-3")}>
        <Link href="/" onClick={onNavigate} aria-label="Evo, ir para o início" className="rounded-ctl p-1">
          {collapsed ? <Cube size={32} priority /> : <LogoHorizontal height={30} />}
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
        ) : items.length === 0 ? (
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
        <ul className="space-y-1">
          {items.map((item) => {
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
                      className="absolute inset-0 rounded-ctl border border-[var(--line)] bg-surface-2"
                      transition={{ type: "spring", stiffness: 520, damping: 40 }}
                    />
                  )}
                  <motion.span
                    className="relative flex"
                    animate={{ scale: active ? 1.08 : 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  >
                    <Icon className={cn("h-5 w-5", active && "text-lav-clara")} strokeWidth={1.75} aria-hidden />
                  </motion.span>
                  {!collapsed && <span className="relative flex-1 truncate">{item.label}</span>}
                </Link>
                <Tip show={collapsed} label={item.label} />
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={cn("shrink-0 space-y-2 pb-5 pt-3", collapsed ? "px-3" : "px-4")}>
        <UpgradeCard collapsed={collapsed} onNavigate={onNavigate} />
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
