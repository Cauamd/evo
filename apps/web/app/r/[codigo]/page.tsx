import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDate, formatDateTime, formatQuantity, isReceiptToken, paymentLabel, type PublicReceipt } from "@evo/core";
import { brl } from "@/lib/format";
import { publicBrand } from "@/lib/publicBrand";
import { PrintButton } from "./PrintButton";
import { WhatsAppButton } from "./WhatsAppButton";

// Comprovante público: abre sem login, com o código difícil de adivinhar. Nunca vai para buscadores.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Comprovante de venda", robots: { index: false, follow: false } };

async function buscar(codigo: string): Promise<PublicReceipt | null> {
  if (!isReceiptToken(codigo)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/rpc/public_receipt`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_token: codigo }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as PublicReceipt | null;
}

export default async function ComprovantePage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const r = await buscar(codigo);
  if (!r) notFound();
  const cancelada = r.status === "canceled";

  const m = publicBrand(r.brand, { name: r.company_name, phone: r.company_phone });

  return (
    <main className="min-h-screen bg-lav-clara px-4 py-8 print:bg-white print:p-0">
      <article style={m.style} aria-label={`Comprovante da venda ${r.number}`} className="print-area mx-auto max-w-[560px] rounded-card bg-white p-6 shadow-[var(--shadow-soft-md)] sm:p-8">
        <header className={m.brand ? "flex items-start gap-4 border-b-2 pb-4" : "flex items-start gap-4"} style={m.rule}>
          {r.company_logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.company_logo_url} alt="" className="h-12 w-12 rounded-[10px] object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-semibold text-ink">{m.name}</h1>
            {(m.phone || m.doc) && <p className="text-[14px] text-ink-soft">{[m.phone, m.doc].filter(Boolean).join(" · ")}</p>}
            {m.address && <p className="text-[13px] text-ink-soft">{m.address}</p>}
          </div>
          <div className="text-right">
            <p className="text-[12px] uppercase tracking-wide text-ink-soft">Venda</p>
            <p className="t-data text-[18px] font-medium text-ink">#{r.number}</p>
          </div>
        </header>

        <p className="mt-4 text-[14px] text-ink-soft">
          {formatDateTime(r.sold_at)}
          {r.customer_first_name ? ` · ${r.customer_first_name}` : ""}
        </p>

        {cancelada && (
          <p role="status" className="mt-4 rounded-[10px] bg-erro/10 px-3 py-2 text-[14px] text-erro-ink">
            Esta venda foi cancelada.
          </p>
        )}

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
            {r.items.map((i, n) => (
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
            {(r.discount_cents > 0 || r.surcharge_cents > 0) && (
              <tr className="border-t border-[var(--line-light)] text-[13px] text-ink-soft">
                <td colSpan={4} className="pt-2 text-right">
                  {r.discount_cents > 0 && `Desconto −${brl(r.discount_cents)} `}
                  {r.surcharge_cents > 0 && `Acréscimo +${brl(r.surcharge_cents)}`}
                </td>
              </tr>
            )}
            <tr className="border-t border-indigo/20">
              <td colSpan={3} className="pt-3 text-right text-ink-soft">Total</td>
              <td className="t-data pt-3 text-right text-[18px] font-medium text-ink" style={m.accent}>{brl(r.total_cents)}</td>
            </tr>
          </tfoot>
        </table>

        <section aria-label="Pagamento" className="mt-6">
          <h2 className="text-[12px] uppercase tracking-wide text-ink-soft">Pagamento</h2>
          <ul className="mt-2 space-y-1.5 text-[14px]">
            {r.payments.map((p, n) => (
              <li key={n} className="flex items-baseline justify-between gap-3">
                <span className="text-ink">
                  {paymentLabel(p.method)}
                  {p.method === "store_credit" && p.due_date ? ` · ${p.paid ? "pago" : `vence em ${formatDate(p.due_date)}`}` : ""}
                </span>
                <span className="t-data text-[13px] text-ink">{brl(p.amount_cents)}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-8 text-center text-[13px] text-ink-soft">{m.brand?.receiptFooter ?? "Obrigado pela preferência!"}</p>
        <div className="no-print mt-6 flex flex-wrap justify-center gap-3">
          <WhatsAppButton code={codigo} companyName={r.company_name} number={r.number} totalCents={r.total_cents} customerFirstName={r.customer_first_name} />
          <PrintButton />
        </div>
      </article>
    </main>
  );
}
