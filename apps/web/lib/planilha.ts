"use client";

/** Lê CSV ou XLSX no navegador e devolve uma matriz de textos (primeira linha = cabeçalho). ADR 0009. */
export async function lerPlanilha(file: File): Promise<string[][]> {
  const nome = file.name.toLowerCase();
  if (nome.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const linhas = await readSheet(file);
    return linhas.map((r) => r.map(celula));
  }
  if (nome.endsWith(".csv") || nome.endsWith(".txt") || file.type === "text/csv") {
    const Papa = (await import("papaparse")).default;
    const texto = await lerTexto(file);
    const r = Papa.parse<string[]>(texto, { skipEmptyLines: "greedy", delimiter: "" });
    return r.data.map((l) => l.map((c) => String(c ?? "")));
  }
  throw new Error("Use um arquivo .csv ou .xlsx (Excel).");
}

/** CSV salvo no Excel em português costuma vir em Windows-1252; tenta UTF-8 primeiro. */
async function lerTexto(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buf);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(buf) : utf8.replace(/^﻿/, "");
}

function celula(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    const d = String(v.getUTCDate()).padStart(2, "0");
    const m = String(v.getUTCMonth() + 1).padStart(2, "0");
    return `${d}/${m}/${v.getUTCFullYear()}`;
  }
  // Número da célula do Excel: vírgula decimal, como a pessoa digitaria.
  if (typeof v === "number") return String(v).replace(".", ",");
  return String(v);
}

export function baixarCsv(nome: string, csv: string) {
  // BOM para o Excel abrir os acentos certos.
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
