import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Página não encontrada", robots: { index: false, follow: false } };

/** Endereço que não existe (inclusive links públicos errados). Em português, sem dizer se o código "quase" existe. */
export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center px-4 py-12">
      <EmptyState
        illustration="search"
        title="Página não encontrada"
        description="Este endereço não existe ou você não tem acesso a ele. Confira o link e tente de novo."
        action={<Button variant="primary" href="/">Ir para o início</Button>}
      />
    </main>
  );
}
