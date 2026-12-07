"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FileSpreadsheet, Package, ShoppingCart, Users } from "lucide-react";
import { toast } from "sonner";
import { useCompany, useCompanyProfile, useCustomers, useFinishOnboarding, useModules, useProducts } from "@evo/data";
import { CompanyProfileCard } from "@/components/features/settings/CompanyProfileCard";
import { ModulesCard } from "@/components/features/team/ModulesCard";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, EmptyState, PageHeader, PageSkeleton, ProgressBar, SectionTag } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";
import { homeHref } from "@/lib/nav";
import { cn } from "@/lib/format";

const PASSOS = ["Sua empresa", "Módulos", "Primeiros cadastros"] as const;

/** Início guiado do dono: dados da empresa, módulos e primeiros produtos (cadastro ou planilha). */
export default function ComecarPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Comecar />
    </Suspense>
  );
}

function Comecar() {
  const router = useRouter();
  const inicial = Number(useSearchParams().get("passo"));
  const { active } = useCompany();
  const { data: profile } = useCompanyProfile();
  const { has, modules } = useModules();
  const produtos = useProducts();
  const clientes = useCustomers();
  const finish = useFinishOnboarding();
  const [passo, setPasso] = useState(inicial >= 1 && inicial <= PASSOS.length ? inicial - 1 : 0);

  useEffect(() => {
    document.title = "Começar · Evo";
  }, []);

  if (active?.role !== "owner") return <EmptyState illustration="box" title="Só o dono faz o início guiado" description="Peça ao dono da empresa para configurar o Evo." />;

  const concluir = async (destino?: string) => {
    try {
      await finish.mutateAsync();
      router.replace(destino ?? homeHref(modules));
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const nProdutos = produtos.data?.length ?? 0;
  const nClientes = clientes.data?.length ?? 0;
  const jaConcluiu = !!profile?.settings.onboardedAt;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        tag={<SectionTag>Começar</SectionTag>}
        first="Vamos deixar tudo pronto."
        second="Leva poucos minutos. Dá para mudar tudo depois em Configurações."
        actions={
          !jaConcluiu && (
            <Button variant="ghost" loading={finish.isPending} onClick={() => void concluir()}>
              Pular por agora
            </Button>
          )
        }
      />

      <nav aria-label="Etapas" className="space-y-3">
        <ol className="flex flex-wrap gap-2">
          {PASSOS.map((p, i) => (
            <li key={p}>
              <button
                type="button"
                onClick={() => setPasso(i)}
                aria-current={i === passo ? "step" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                  i === passo ? "border-indigo bg-indigo text-white" : i < passo ? "border-sucesso/40 bg-sucesso/10 text-ink" : "border-[var(--line-light)] bg-white text-ink-soft hover:text-ink",
                )}
              >
                <span className="t-data flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[12px]">{i < passo ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}</span>
                {p}
              </button>
            </li>
          ))}
        </ol>
        <ProgressBar value={passo + 1} max={PASSOS.length} className="max-w-md" />
      </nav>

      {passo === 0 && <CompanyProfileCard submitLabel="Salvar e continuar" onSaved={() => setPasso(1)} />}

      {passo === 1 && (
        <>
          <ModulesCard />
          <Navegacao voltar={() => setPasso(0)} seguir={() => setPasso(2)} />
        </>
      )}

      {passo === 2 && (
        <>
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<Package className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Seus produtos" subtitle={nProdutos ? `${nProdutos} cadastrados até agora.` : "Cadastre um por um ou traga todos de uma planilha."} />
            <div className="mt-4 flex flex-wrap gap-2">
              {has("products") ? (
                <>
                  <Button variant="primary" icon={<FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/importar?tipo=produtos&volta=comecar")}>
                      Importar planilha
                    </Button>
                  <Button variant="secondary" icon={<Package className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/produtos?novo=1")}>
                      Cadastrar um produto
                    </Button>
                </>
              ) : (
                <p className="t-caption text-ink-soft">Ligue o módulo Produtos na etapa anterior.</p>
              )}
            </div>
          </Card>
          {has("customers") && (
            <Card className="p-5 sm:p-6">
              <CardHeader icon={<Users className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Seus clientes (opcional)" subtitle={nClientes ? `${nClientes} cadastrados até agora.` : "Se você já tem uma lista, traga de uma vez."} />
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/importar?tipo=clientes&volta=comecar")}>
                    Importar clientes
                  </Button>
              </div>
            </Card>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setPasso(1)}>
              Voltar
            </Button>
            <div className="flex flex-wrap gap-2">
              {has("sales") && (
                <Button variant="primary" loading={finish.isPending} icon={<ShoppingCart className="h-4 w-4" strokeWidth={1.75} />} onClick={() => void concluir("/vendas?nova=1")}>
                  Concluir e fazer a primeira venda
                </Button>
              )}
              <Button variant={has("sales") ? "secondary" : "primary"} loading={finish.isPending} onClick={() => void concluir()}>
                Concluir
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Navegacao({ voltar, seguir }: { voltar: () => void; seguir: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />} onClick={voltar}>
        Voltar
      </Button>
      <Button variant="primary" onClick={seguir}>
        Continuar <ArrowRight className="ml-1 h-4 w-4" strokeWidth={1.75} aria-hidden />
      </Button>
    </div>
  );
}
