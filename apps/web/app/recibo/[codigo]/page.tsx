import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDate, isQuoteCode, periodLabel, type PublicPayrollReceipt } from "@evo/core";
import { brl } from "@/lib/format";
import { PrintButton } from "@/app/r/[codigo]/PrintButton";

// Recibo de pagamento público: abre sem login, com o código difícil de adivinhar. Nunca vai para buscadores.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recibo de pagamento", robots: { index: false, follow: false } };

async function buscar(codigo: string): Promise<PublicPayrollReceipt | null> {
  if (!isQuoteCode(codigo)) return null; // mesmo formato: 64 caracteres hexadecimais
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/rpc/public_payroll_receipt`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_code: codigo }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as PublicPayrollReceipt | null;
}

export default async function ReciboPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const r = await buscar(codigo);
  if (!r) notFound();
  const linhas: [string, number, "mais" | "menos"][] = [["Valor base", r.base_cents, "mais"]];
  if (r.commission_cents > 0) linhas.push([`Comissão (vendas ${brl(r.sales_cents)})`, r.commission_cents, "mais"]);
  if (r.advances_cents > 0) linhas.push(["Vales", r.advances_cents, "menos"]);
  if (r.discounts_cents > 0) linhas.push(["Descontos", r.discounts_cents, "menos"]);

  return (
    <main className="min-h-screen bg-lav-clara px-4 py-8 print:bg-white print:p-0">
      <article aria-label="Recibo de pagamento" className="print-area relative mx-auto max-w-[560px] overflow-hidden rounded-card bg-white p-6 shadow-[var(--shadow-soft-md)] sm:p-8">
        {r.watermark && (
          <p aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-[56px] font-bold uppercase tracking-widest text-ink/[0.05] [transform:rotate(-24deg)]">
            Evo
          </p>
        )}
        <header>
          <h1 className="text-[20px] font-semibold text-ink">{r.company_name}</h1>
          <p className="text-[14px] text-ink-soft">Recibo de pagamento · {periodLabel(r.period)}</p>
        </header>
        <p className="mt-5 text-[16px] text-ink">
          {r.employee_name}
          {r.employee_role ? <span className="text-ink-soft"> · {r.employee_role}</span> : null}
        </p>
        <ul className="mt-5 divide-y divide-[var(--line-light)] text-[15px]">
          {linhas.map(([nome, valor, sinal]) => (
            <li key={nome} className="flex items-baseline justify-between py-2.5">
              <span>{nome}{nome === "Valor base" && r.days ? ` (${r.days} dias)` : ""}</span>
              <span className="t-data">{sinal === "menos" ? "−" : ""}{brl(valor)}</span>
            </li>
          ))}
          <li className="flex items-baseline justify-between py-3 text-[18px] font-medium">
            <span>Total pago</span>
            <span className="t-data">{brl(r.total_cents)}</span>
          </li>
        </ul>
        <p className="mt-4 text-[13px] text-ink-soft">Pago em {formatDate(r.paid_at)}.</p>
        <div className="no-print mt-6 flex justify-center">
          <PrintButton />
        </div>
      </article>
    </main>
  );
}
