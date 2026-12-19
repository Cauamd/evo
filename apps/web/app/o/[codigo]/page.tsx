import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QUOTE_STATUS_LABEL, formatDate, formatQuantity, isQuoteCode, type PublicQuote } from "@evo/core";
import { brl } from "@/lib/format";
import { publicBrand } from "@/lib/publicBrand";
import { DecideButtons } from "./DecideButtons";

// Orçamento público: abre sem login, com o código difícil de adivinhar. Nunca vai para buscadores.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orçamento", robots: { index: false, follow: false } };

async function buscar(codigo: string): Promise<PublicQuote | null> {
  if (!isQuoteCode(codigo)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/rpc/public_quote`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_code: codigo }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as PublicQuote | null;
}

export default async function OrcamentoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const q = await buscar(codigo);
  if (!q) notFound();

  const m = publicBrand(q.brand, { name: q.company_name, phone: q.company_phone });

  return (
    <main className="min-h-screen bg-lav-clara px-4 py-8 print:bg-white print:p-0">
      <article style={m.style} aria-label={`Orçamento ${q.number}`} className="print-area mx-auto max-w-[560px] rounded-card bg-white p-6 shadow-[var(--shadow-soft-md)] sm:p-8">
        <header className={m.brand ? "flex items-start gap-4 border-b-2 pb-4" : "flex items-start gap-4"} style={m.rule}>
          {q.company_logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.company_logo_url} alt="" className="h-12 w-12 rounded-[10px] object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-semibold text-ink">{m.name}</h1>
            {(m.phone || m.doc) && <p className="text-[14px] text-ink-soft">{[m.phone, m.doc].filter(Boolean).join(" · ")}</p>}
            {m.address && <p className="text-[13px] text-ink-soft">{m.address}</p>}
          </div>
          <div className="text-right">
            <p className="text-[12px] uppercase tracking-wide text-ink-soft">Orçamento</p>
            <p className="t-data text-[18px] font-medium text-ink">#{q.number}</p>
          </div>
        </header>

        <p className="mt-4 text-[14px] text-ink-soft">
          {q.customer_first_name ? `Para ${q.customer_first_name} · ` : ""}Válido até {formatDate(q.valid_until)}
        </p>

        <table className="mt-6 w-full text-[14px]">
          <thead>
            <tr className="text-[12px] text-ink-soft">
              <th scope="col" className="py-2 text-left font-normal">Item</th>
              <th scope="col" className="py-2 text-right font-normal">Qtd.</th>
              <th scope="col" className="py-2 text-right font-normal">Preço</th>
              <th scope="col" className="py-2 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((i, n) => (
              <tr key={n} className="border-t border-[var(--line-light)]">
                <td className="py-2.5 pr-3 text-ink">
                  {i.description}
                  {i.discount_cents > 0 && <span className="block text-[12px] text-ink-soft">desconto {brl(i.discount_cents)}</span>}
                </td>
                <td className="t-data py-2.5 text-right text-[13px]">{formatQuantity(i.quantity)}</td>
                <td className="t-data py-2.5 text-right text-[13px]">{brl(i.unit_price_cents)}</td>
                <td className="t-data py-2.5 text-right text-[13px]">{brl(i.total_cents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {q.discount_cents > 0 && (
              <tr className="border-t border-[var(--line-light)] text-[13px] text-ink-soft">
                <td colSpan={4} className="pt-2 text-right">Desconto −{brl(q.discount_cents)}</td>
              </tr>
            )}
            <tr className="border-t border-indigo/20">
              <td colSpan={3} className="pt-3 text-right text-ink-soft">Total</td>
              <td className="t-data pt-3 text-right text-[18px] font-medium text-ink" style={m.accent}>{brl(q.total_cents)}</td>
            </tr>
          </tfoot>
        </table>

        {q.notes && <p className="mt-6 whitespace-pre-line text-[14px] text-ink-soft">{q.notes}</p>}
        {m.brand?.thanks && <p className="mt-6 text-center text-[13px] text-ink-soft">{m.brand.thanks}</p>}

        <section aria-label="Sua resposta" className="no-print mt-8">
          {q.status === "sent" ? (
            <DecideButtons code={codigo} />
          ) : (
            <p role="status" className="rounded-[10px] bg-lav-clara px-4 py-3 text-center text-[15px] text-ink">
              {q.status === "expired"
                ? "Este orçamento venceu. Peça um novo ao vendedor."
                : q.status === "canceled"
                  ? "Cancelado pela loja. Fale com o vendedor se precisar de um novo orçamento."
                  : `Situação: ${QUOTE_STATUS_LABEL[q.status]}`}
            </p>
          )}
        </section>
      </article>
    </main>
  );
}
