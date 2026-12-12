import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCompact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
const intFmt = new Intl.NumberFormat("pt-BR");

/** R$ 1.234,56 (com espaço normal, não o NBSP do Intl, para CSV e leitura) */
export const money = (v: number) => brlFmt.format(v).replace(/ /g, " ");
export const moneyCompact = (v: number) => brlCompact.format(v).replace(/ /g, " ");
export const int = (v: number) => intFmt.format(v);
export const pct = (v: number, digits = 1) =>
  `${v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

export const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function dateBR(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}
export function dateShort(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS_SHORT[d.getMonth()]}`;
}
export function dateTimeBR(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}
/** yyyy-mm-dd para <input type="date"> */
export function toInputDate(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function fromInputDate(v: string) {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d, 12).toISOString();
}
export function daysBetween(a: string | Date, b: string | Date) {
  const ms = new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}
export function relativeDays(iso: string) {
  const d = daysBetween(new Date(), iso);
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  if (d === -1) return "ontem";
  return d > 0 ? `em ${d} dias` : `há ${-d} dias`;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/* ───────────── Máscaras ───────────── */
export const onlyDigits = (v: string) => v.replace(/\D/g, "");

export function maskCPF(v: string) {
  return onlyDigits(v)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}
export function maskCNPJ(v: string) {
  return onlyDigits(v)
    .slice(0, 14)
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}
export function maskCEP(v: string) {
  return onlyDigits(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}
export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
/** Converte "1.234,56" ou "1234.56" em número */
export function parseMoney(v: string | number): number {
  if (typeof v === "number") return v;
  const s = v.replace(/[^\d,.-]/g, "");
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(s) || 0;
}

export function whatsappLink(phone: string, message?: string) {
  const d = onlyDigits(phone);
  const full = d.startsWith("55") ? d : `55${d}`;
  return `https://wa.me/${full}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export function uid(prefix = "") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Exporta linhas para CSV (separador ; para abrir certo no Excel pt-BR) */
export function downloadCSV(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (c: string | number) => {
    const s = String(c);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [header, ...rows].map((r) => r.map(esc).join(";")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** CPF (até 11 números) ou CNPJ (14) com máscara enquanto digita. */
export function maskDocument(v: string) {
  return onlyDigits(v).length <= 11 ? maskCPF(v) : maskCNPJ(v);
}

/** Centavos -> "R$ 1.234,56" (banco guarda dinheiro em centavos). */
export const brl = (cents: number) => money(cents / 100);
/** Reais (campo de valor) -> centavos inteiros. */
export const toCents = (reais: number) => Math.round((Number.isFinite(reais) ? reais : 0) * 100);

/** Compara ignorando maiúsculas, acentos e espaços extras */
const normalizar = (s: string) =>
  s
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export const sameText = (a: string, b: string) => normalizar(a) === normalizar(b);
