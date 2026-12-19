"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { create } from "zustand";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/useMounted";
import { Package, Plus, Search, Settings, Crown, Truck, User, CornerDownLeft } from "lucide-react";
import { formatQuantity } from "@evo/core";
import { useCustomers, useModules, usePermissions, useProducts, useSuppliers } from "@evo/data";
import { brl } from "@/lib/format";
import { useNavEntries } from "./useNav";

interface CmdState {
  open: boolean;
  setOpen: (v: boolean) => void;
}
export const useCommand = create<CmdState>()((set) => ({ open: false, setOpen: (open) => set({ open }) }));

const itemCls =
  "flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave data-[selected=true]:bg-surface-2 data-[selected=true]:text-lav-clara";

/** Cadastros só são buscados com a paleta aberta (estes blocos montam junto com ela). */
function CustomerResults({ go }: { go: (href: string) => void }) {
  const { data = [] } = useCustomers();
  return (
    <Command.Group heading="Clientes" className="cmdk-group">
      {data.filter((c) => c.active).map((c) => (
        <Command.Item key={c.id} className={itemCls} onSelect={() => go(`/clientes/${c.id}`)} value={`cliente ${c.name} ${c.phone ?? ""} ${c.address.city ?? ""} ${c.document ?? ""} ${c.id}`}>
          <User className="h-4 w-4" strokeWidth={1.75} />
          <span className="flex-1 truncate">{c.name}</span>
          <span className="t-caption text-lav-suave/70">{c.address.city}</span>
        </Command.Item>
      ))}
    </Command.Group>
  );
}

function ProductResults({ go }: { go: (href: string) => void }) {
  const { data = [] } = useProducts();
  return (
    <Command.Group heading="Produtos" className="cmdk-group">
      {data.filter((p) => p.active && !p.parentId).map((p) => (
        <Command.Item key={p.id} className={itemCls} onSelect={() => go(`/produtos?q=${encodeURIComponent(p.name)}`)} value={`produto ${p.name} ${p.categoryName} ${p.id}`}>
          <Package className="h-4 w-4" strokeWidth={1.75} />
          <span className="flex-1 truncate">{p.name}</span>
          <span className="t-data text-[12px] text-lav-suave/70">
            {brl(p.priceCents)}
            {p.trackStock && ` · ${formatQuantity(p.stock, p.unit)}`}
          </span>
        </Command.Item>
      ))}
    </Command.Group>
  );
}

function SupplierResults({ go }: { go: (href: string) => void }) {
  const { data = [] } = useSuppliers();
  return (
    <Command.Group heading="Fornecedores" className="cmdk-group">
      {data.filter((s) => s.active).map((s) => (
        <Command.Item key={s.id} className={itemCls} onSelect={() => go(`/fornecedores?q=${encodeURIComponent(s.name)}`)} value={`fornecedor ${s.name} ${s.links.map((l) => l.name).join(" ")} ${s.id}`}>
          <Truck className="h-4 w-4" strokeWidth={1.75} />
          <span className="flex-1 truncate">{s.name}</span>
        </Command.Item>
      ))}
    </Command.Group>
  );
}

export function CommandMenu() {
  const mounted = useMounted();
  const { open, setOpen } = useCommand();
  const router = useRouter();
  const { modules } = useModules();
  const navItems = useNavEntries().flatMap((g) => g.items).filter((n) => !n.locked);
  const { isOwner, canRoute } = usePermissions();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useCommand.getState().open);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-base/70 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 480, damping: 36 }}
            className="relative w-full max-w-[620px] overflow-hidden rounded-[20px] border border-[var(--line)] bg-surface-1 shadow-[var(--shadow-lg)]"
          >
            <Command
              label="Paleta de comandos"
              loop
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
            >
              <div className="flex items-center gap-3 border-b border-[var(--line)] px-4">
                <Search className="h-5 w-5 text-lav-suave" strokeWidth={1.75} aria-hidden />
                <Command.Input
                  autoFocus
                  placeholder="Buscar página, cliente, produto ou ação…"
                  className="h-14 w-full bg-transparent text-[16px] text-lav-clara outline-none placeholder:text-lav-suave/55 focus-visible:shadow-none focus-visible:outline-none"
                />
                <kbd className="t-tag rounded-[6px] border border-[var(--line)] px-1.5 py-0.5 text-lav-suave">Esc</kbd>
              </div>
              <Command.List className="scroll-thin-dark max-h-[min(60vh,440px)] overflow-y-auto p-2">
                <Command.Empty className="px-3 py-10 text-center text-[14px] text-lav-suave">Nada encontrado. Tente outro nome.</Command.Empty>

                <Command.Group heading="Ações rápidas" className="cmdk-group">
                  {modules.includes("sales") && (
                    <Command.Item className={itemCls} onSelect={() => go("/vendas?nova=1")} value="nova venda registrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Nova venda
                  </Command.Item>
                  )}
                  {modules.includes("customers") && (
                    <Command.Item className={itemCls} onSelect={() => go("/clientes?novo=1")} value="novo cliente cadastrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Novo cliente
                  </Command.Item>
                  )}
                  {modules.includes("products") && (
                    <Command.Item className={itemCls} onSelect={() => go("/produtos?novo=1")} value="novo produto cadastrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Novo produto
                  </Command.Item>
                  )}
                  {modules.includes("purchases") && (
                    <Command.Item className={itemCls} onSelect={() => go("/compras?nova=1")} value="nova compra registrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Nova compra
                  </Command.Item>
                  )}
                </Command.Group>

                <Command.Group heading="Ir para" className="cmdk-group">
                  {navItems.map((n) => (
                    <Command.Item key={n.href} className={itemCls} onSelect={() => go(n.href)} value={`ir ${n.label}`}>
                      <n.icon className="h-4 w-4" strokeWidth={1.75} /> {n.label}
                    </Command.Item>
                  ))}
                  {isOwner && (
                  <Command.Item className={itemCls} onSelect={() => go("/planos")} value="ir planos virar pro">
                    <Crown className="h-4 w-4" strokeWidth={1.75} /> Planos
                  </Command.Item>
                  )}
                  <Command.Item className={itemCls} onSelect={() => go("/configuracoes")} value="ir configurações perfil">
                    <Settings className="h-4 w-4" strokeWidth={1.75} /> Configurações
                  </Command.Item>
                </Command.Group>

                {modules.includes("customers") && canRoute("/clientes") && <CustomerResults go={go} />}
                {modules.includes("products") && canRoute("/produtos") && <ProductResults go={go} />}
                {modules.includes("purchases") && canRoute("/fornecedores") && <SupplierResults go={go} />}
              </Command.List>
              <div className="flex items-center gap-4 border-t border-[var(--line)] px-4 py-2.5 text-[12px] text-lav-suave/70">
                <span className="inline-flex items-center gap-1.5">
                  <CornerDownLeft className="h-3.5 w-3.5" strokeWidth={1.75} /> abrir
                </span>
                <span>↑ ↓ navegar</span>
                <span className="ml-auto t-tag">Ctrl K</span>
              </div>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
