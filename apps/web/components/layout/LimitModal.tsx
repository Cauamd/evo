"use client";

import { useEffect, useState } from "react";
import { LIMIT_LABEL, PLAN_IDS, type LimitKind, moduleInfo, planById } from "@evo/core";
import { usePlan } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PLAN_LABEL, planById as offer, planPriceLabel } from "@/lib/plans";
import { ShieldCheck } from "lucide-react";

/** Evento global: qualquer erro 53400 do banco abre este aviso (veja Providers). */
export const LIMIT_EVENT = "evo:limit";

export function LimitModal() {
  // Tipo de limite (products, customers...) ou chave de um módulo que não faz parte do plano.
  const [aviso, setAviso] = useState<string | null>(null);
  const plan = usePlan();
  useEffect(() => {
    const on = (e: Event) => setAviso((e as CustomEvent<string>).detail);
    window.addEventListener(LIMIT_EVENT, on);
    return () => window.removeEventListener(LIMIT_EVENT, on);
  }, []);
  const kind = aviso && aviso in LIMIT_LABEL ? (aviso as LimitKind) : null;
  const modulo = aviso && !kind ? moduleInfo(aviso) : undefined;
  const label = kind ? LIMIT_LABEL[kind] : null;
  const limit = kind ? planById(plan).limits[kind] : null;
  // plano seguinte que já tira este limite (ou o próximo acima, quando o bloqueio é de módulo)
  const proximo = kind === "users" ? (plan === "completo" ? "deluxe" : "completo") : kind === "units" ? "deluxe" : "pro";
  const alvo = !modulo && PLAN_IDS.indexOf(proximo) > PLAN_IDS.indexOf(plan) ? proximo : null;
  return (
    <Modal
      open={aviso !== null}
      onClose={() => setAviso(null)}
      size="sm"
      title={kind ? "Você chegou ao limite do plano" : "Recurso fora do seu plano"}
      description={
        modulo
          ? `${modulo.label} só faz alterações em planos maiores. Você continua podendo consultar o que já está lá. Escolha um plano maior para continuar.`
          : label
          ? `O plano ${planById(plan).name} permite ${limit ?? "um número limitado de"} ${label.many}${label.per ? ` ${label.per}` : ""}. Escolha um plano maior para continuar.`
          : "Escolha um plano maior para continuar."
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => setAviso(null)}>
            Agora não
          </Button>
          <Button variant="primary" href={alvo ? `/planos?assinar=${alvo}` : "/planos"} onClick={() => setAviso(null)}>
            {alvo ? `Ir para o ${PLAN_LABEL[alvo]} · ${planPriceLabel(offer(alvo))}` : "Ver planos"}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-[14px] bg-lav-clara px-4 py-3 text-[14px] leading-[22px] text-ink">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo" strokeWidth={1.75} aria-hidden />
        <p>
          Nada foi perdido: o que você digitou continua no formulário{label ? ` e todos os seus ${label.many} seguem salvos` : " e seus dados seguem salvos"}. Depois de mudar de plano, é só salvar de novo.
        </p>
      </div>
    </Modal>
  );
}
