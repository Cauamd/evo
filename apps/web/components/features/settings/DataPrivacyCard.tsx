"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@evo/core";
import { useCancelCompanyDeletion, useCompanyProfile, useDeleteMyAccount, usePermissions, useRequestCompanyDeletion } from "@evo/data";
import { useAuth } from "@/lib/store/auth";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Card, CardHeader } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

type Que = "empresa" | "conta" | null;

/** Seus dados (LGPD): baixar, excluir a empresa (30 dias para desfazer) e excluir a conta. */
export function DataPrivacyCard() {
  const router = useRouter();
  const logout = useAuth((s) => s.logout);
  const { isOwner } = usePermissions();
  const { data: profile } = useCompanyProfile();
  const pedir = useRequestCompanyDeletion();
  const desfazer = useCancelCompanyDeletion();
  const apagarConta = useDeleteMyAccount();
  const [que, setQue] = useState<Que>(null);
  const [texto, setTexto] = useState("");

  const agendada = profile?.deletionScheduledFor ?? null;
  const frase = que === "conta" ? "EXCLUIR MINHA CONTA" : "EXCLUIR";
  const ok = texto.trim() === frase;
  const fechar = () => {
    setQue(null);
    setTexto("");
  };

  const confirmar = async () => {
    try {
      if (que === "empresa") {
        const quando = await pedir.mutateAsync(texto.trim());
        toast.success(`Exclusão agendada para ${formatDate(quando)}. Até lá você pode desfazer.`);
        fechar();
      } else if (que === "conta") {
        await apagarConta.mutateAsync(texto.trim());
        toast.success("Sua conta foi excluída.");
        logout();
        router.replace("/login");
      }
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<ShieldAlert className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Seus dados e privacidade"
        subtitle="Baixe seus dados e, se quiser, peça a exclusão da empresa ou da sua conta."
      />
      {agendada && (
        <div role="status" className="mt-5 flex gap-3 rounded-ctl border border-erro-ink/30 bg-erro-ink/[0.06] p-4 text-[14px] text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-erro-ink" strokeWidth={1.75} />
          <div>
            <p className="font-medium">Esta empresa será excluída em {formatDate(agendada)}.</p>
            <p className="mt-1 text-ink-soft">Até lá os dados só podem ser lidos e baixados. {isOwner ? "Mudou de ideia? Desfaça abaixo." : "Só o dono pode desfazer."}</p>
          </div>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" href="/assinatura">
          Baixar meus dados
        </Button>
        {isOwner && agendada && (
          <Button
            variant="primary"
            loading={desfazer.isPending}
            onClick={() => desfazer.mutate(undefined, { onSuccess: () => toast.success("Exclusão desfeita."), onError: (e) => toast.error(errorText(e)) })}
          >
            Desfazer a exclusão
          </Button>
        )}
        {isOwner && !agendada && (
          <Button variant="danger" onClick={() => setQue("empresa")}>
            Excluir esta empresa
          </Button>
        )}
        <Button variant="ghost" onClick={() => setQue("conta")}>
          Excluir minha conta
        </Button>
      </div>

      <Modal
        open={que !== null}
        onClose={fechar}
        size="sm"
        title={que === "conta" ? "Excluir minha conta" : "Excluir esta empresa"}
        description={
          que === "conta"
            ? "Seu acesso é apagado agora e não dá para voltar. Se você é dono de uma empresa, peça a exclusão dela antes."
            : "A empresa fica 30 dias só para leitura e depois é apagada de vez, com clientes, produtos, vendas e estoque. Até o fim do prazo você pode desfazer. Baixe seus dados antes."
        }
        footer={
          <>
            <Button variant="secondary" onClick={fechar}>
              Voltar
            </Button>
            <Button variant="danger" disabled={!ok} loading={pedir.isPending || apagarConta.isPending} onClick={confirmar}>
              {que === "conta" ? "Excluir minha conta" : "Agendar exclusão"}
            </Button>
          </>
        }
      >
        <Field label={`Digite ${frase} para confirmar`} htmlFor="lgpd-confirma">
          <Input id="lgpd-confirma" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" data-autofocus />
        </Field>
      </Modal>
    </Card>
  );
}
