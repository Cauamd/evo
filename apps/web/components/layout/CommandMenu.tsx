"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { create } from "zustand";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/useMounted";
import { Plus, Search, Settings, Crown, CornerDownLeft, User, Package, Truck, Receipt } from "lucide-react";
import { matchesSearch, normalizeSearch } from "@evo/core";
import { useCustomers, useModules, usePermissions, useProducts, useSuppliers } from "@evo/data";
import { useNavEntries } from "./useNav";

interface CmdState {
  open: boolean;
  setOpen: (v: boolean) => void;
}
export const useCommand = create<CmdState>()((set) => ({ open: false, setOpen: (open) => set({ open }) }));

const itemCls =
  "flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] text-lav-suave data-[selected=true]:bg-surface-2 data-[selected=true]:text-lav-clara";

const MAX_POR_GRUPO = 5;

/**
 * Registros achados pela busca: clientes, produtos, fornecedores e venda pelo número.
 * Só existe com a paleta aberta e 2+ letras digitadas, para não carregar listas à toa; mostra só o que o módulo e o perfil liberam.
 */
function Registros({ busca, go }: { busca: string; go: (href: string) => void }) {
  const { modules } = useModules();
  const { canScreen } = usePermissions();
  const verClientes = modules.includes("customers") && canScreen("customers");
  const verProdutos = modules.includes("products") && canScreen("products");
  const verFornecedores = modules.includes("purchases") && canScreen("purchases");
  const verVendas = modules.includes("sales") && canScreen("sales");
  const clientes = useCustomers();
  const produtos = useProducts();
  const fornecedores = useSuppliers();

  const achados = useMemo(() => {
    const clientesAchados = verClientes
      ? (clientes.data ?? []).filter((c) => c.active && matchesSearch(busca, c.name, c.phone, c.phone?.replace(/\D/g, ""), c.email)).slice(0, MAX_POR_GRUPO)
      : [];
    const produtosAchados = verProdutos
      ? (produtos.data ?? []).filter((p) => p.active && matchesSearch(busca, p.name, p.sku, p.barcode)).slice(0, MAX_POR_GRUPO)
      : [];
    const fornecedoresAchados = verFornecedores
      ? (fornecedores.data ?? []).filter((f) => f.active && matchesSearch(busca, f.name, f.phone)).slice(0, MAX_POR_GRUPO)
      : [];
    return { clientesAchados, produtosAchados, fornecedoresAchados };
  }, [busca, clientes.data, produtos.data, fornecedores.data, verClientes, verProdutos, verFornecedores]);

  const numero = /^#?\d{1,9}$/.test(busca.trim()) ? busca.trim().replace("#", "") : null;
  const { clientesAchados, produtosAchados, fornecedoresAchados } = achados;

  return (
    <>
      {verVendas && numero && (
        <Command.Group heading="Vendas" className="cmdk-group">
          <Command.Item className={itemCls} onSelect={() => go(`/vendas?q=${numero}`)} value={`venda ${numero}`}>
            <Receipt className="h-4 w-4" strokeWidth={1.75} /> Venda nº {numero}
          </Command.Item>
        </Command.Group>
      )}
      {clientesAchados.length > 0 && (
        <Command.Group heading="Clientes" className="cmdk-group">
          {clientesAchados.map((c) => (
            <Command.Item key={c.id} className={itemCls} onSelect={() => go(`/clientes/${c.id}`)} value={`cliente ${c.id}`}>
              <User className="h-4 w-4" strokeWidth={1.75} /> <span className="truncate">{c.name}</span>
              {c.phone && <span className="t-data ml-auto shrink-0 text-[12px] text-lav-suave/70">{c.phone}</span>}
            </Command.Item>
          ))}
        </Command.Group>
      )}
      {produtosAchados.length > 0 && (
        <Command.Group heading="Produtos" className="cmdk-group">
          {produtosAchados.map((p) => (
            <Command.Item key={p.id} className={itemCls} onSelect={() => go(`/produtos?q=${encodeURIComponent(p.name)}`)} value={`produto ${p.id}`}>
              <Package className="h-4 w-4" strokeWidth={1.75} /> <span className="truncate">{p.name}</span>
            </Command.Item>
          ))}
        </Command.Group>
      )}
      {fornecedoresAchados.length > 0 && (
        <Command.Group heading="Fornecedores" className="cmdk-group">
          {fornecedoresAchados.map((f) => (
            <Command.Item key={f.id} className={itemCls} onSelect={() => go(`/fornecedores?q=${encodeURIComponent(f.name)}`)} value={`fornecedor ${f.id}`}>
              <Truck className="h-4 w-4" strokeWidth={1.75} /> <span className="truncate">{f.name}</span>
            </Command.Item>
          ))}
        </Command.Group>
      )}
    </>
  );
}

export function CommandMenu() {
  const mounted = useMounted();
  const { open, setOpen } = useCommand();
  const router = useRouter();
  const { modules } = useModules();
  const navItems = useNavEntries().flatMap((g) => g.items);
  const [busca, setBusca] = useState("");
  // Texto com 2+ letras (ou um número de venda) procura também nos registros.
  const procuraRegistros = normalizeSearch(busca).length >= 2 || /^#?\d+$/.test(busca.trim());
  const mostra = (...textos: string[]) => matchesSearch(busca, ...textos);
  const temAcao =
    (modules.includes("sales") && mostra("nova venda registrar")) ||
    (modules.includes("customers") && mostra("novo cliente cadastrar")) ||
    (modules.includes("products") && mostra("novo produto cadastrar")) ||
    (modules.includes("purchases") && mostra("nova compra registrar"));
  const paginas = navItems.filter((n) => mostra("ir", n.label));
  const temPagina = paginas.length > 0 || mostra("ir planos virar pro") || mostra("ir configurações perfil");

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

  // Ao fechar, a busca volta vazia.
  if (!open && busca !== "") setBusca("");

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
              shouldFilter={false}
              loop
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
            >
              <div className="flex items-center gap-3 border-b border-[var(--line)] px-4">
                <Search className="h-5 w-5 text-lav-suave" strokeWidth={1.75} aria-hidden />
                <Command.Input
                  autoFocus
                  value={busca}
                  onValueChange={setBusca}
                  placeholder="Buscar página, ação, cliente ou produto…"
                  className="h-14 w-full bg-transparent text-[16px] text-lav-clara outline-none placeholder:text-lav-suave/55 focus-visible:shadow-none focus-visible:outline-none"
                />
                <kbd className="t-tag rounded-[6px] border border-[var(--line)] px-1.5 py-0.5 text-lav-suave">Esc</kbd>
              </div>
              <Command.List className="scroll-thin-dark max-h-[min(60vh,440px)] overflow-y-auto p-2">
                <Command.Empty className="px-3 py-10 text-center text-[14px] text-lav-suave">Nada encontrado. Tente outro nome.</Command.Empty>

                {temAcao && <Command.Group heading="Ações rápidas" className="cmdk-group">
                  {modules.includes("sales") && mostra("nova venda registrar") && (
                    <Command.Item className={itemCls} onSelect={() => go("/vendas?nova=1")} value="nova venda registrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Nova venda
                  </Command.Item>
                  )}
                  {modules.includes("customers") && mostra("novo cliente cadastrar") && (
                    <Command.Item className={itemCls} onSelect={() => go("/clientes?novo=1")} value="novo cliente cadastrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Novo cliente
                  </Command.Item>
                  )}
                  {modules.includes("products") && mostra("novo produto cadastrar") && (
                    <Command.Item className={itemCls} onSelect={() => go("/produtos?novo=1")} value="novo produto cadastrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Novo produto
                  </Command.Item>
                  )}
                  {modules.includes("purchases") && mostra("nova compra registrar") && (
                    <Command.Item className={itemCls} onSelect={() => go("/compras?nova=1")} value="nova compra registrar">
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Nova compra
                  </Command.Item>
                  )}
                </Command.Group>}

                {temPagina && <Command.Group heading="Ir para" className="cmdk-group">
                  {paginas.map((n) => (
                    <Command.Item key={n.href} className={itemCls} onSelect={() => go(n.href)} value={`ir ${n.label}`}>
                      <n.icon className="h-4 w-4" strokeWidth={1.75} /> {n.label}
                    </Command.Item>
                  ))}
                  {mostra("ir planos virar pro") && (
                    <Command.Item className={itemCls} onSelect={() => go("/planos")} value="ir planos virar pro">
                      <Crown className="h-4 w-4" strokeWidth={1.75} /> Planos
                    </Command.Item>
                  )}
                  {mostra("ir configurações perfil") && (
                    <Command.Item className={itemCls} onSelect={() => go("/configuracoes")} value="ir configurações perfil">
                      <Settings className="h-4 w-4" strokeWidth={1.75} /> Configurações
                    </Command.Item>
                  )}
                </Command.Group>}
                {procuraRegistros && <Registros busca={busca} go={go} />}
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
