import type { ReactNode } from "react";
import Link from "next/link";
import { EVO_CONTACT } from "@/lib/plans";

/**
 * Casca das páginas públicas de Termos de Uso e Política de Privacidade.
 * O texto jurídico é fornecido pelo dono do produto (CLAUDE.md): enquanto não chega, a página avisa
 * que o texto está em revisão e mostra o contato. Quando o texto chegar, ele entra como `children`.
 */
export function LegalPage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="min-h-screen bg-lav-clara px-4 py-10">
      <article className="mx-auto max-w-[720px] rounded-card bg-white p-6 shadow-[var(--shadow-soft-md)] sm:p-10">
        <p className="text-[13px] font-medium uppercase tracking-wide text-ink-soft">Evo</p>
        <h1 className="mt-1 text-[28px] font-semibold leading-9 text-ink">{title}</h1>
        {children ?? (
          <div role="status" className="mt-6 rounded-ctl border border-[var(--line-light)] bg-[#f7f8ff] p-4 text-[15px] leading-6 text-ink">
            <p className="font-medium">Texto em revisão</p>
            <p className="mt-1 text-ink-soft">
              Estamos finalizando este documento e ele será publicado aqui antes de a Evo abrir para o público.
              Se tiver qualquer dúvida sobre seus dados, fale com a gente em{" "}
              <a className="text-indigo underline underline-offset-4" href={`mailto:${EVO_CONTACT.email}`}>
                {EVO_CONTACT.email}
              </a>
              .
            </p>
          </div>
        )}
        <p className="mt-8 text-[14px]">
          <Link href="/cadastro" className="text-indigo underline underline-offset-4">
            Voltar ao cadastro
          </Link>
        </p>
      </article>
    </main>
  );
}
