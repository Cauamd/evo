"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { decidirOrcamento } from "./actions";

export function DecideButtons({ code }: { code: string }) {
  const [feito, setFeito] = useState<"approved" | "declined" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState<boolean | null>(null);

  const decidir = async (aprovar: boolean) => {
    setCarregando(aprovar);
    setErro(null);
    const r = await decidirOrcamento(code, aprovar);
    setCarregando(null);
    if (r.ok) setFeito(r.status === "approved" ? "approved" : "declined");
    else setErro(r.error);
  };

  if (feito)
    return (
      <p role="status" className="rounded-[10px] bg-lav-clara px-4 py-3 text-center text-[15px] text-ink">
        {feito === "approved" ? "Orçamento aprovado! O vendedor vai entrar em contato." : "Orçamento recusado. Obrigado pelo retorno."}
      </p>
    );

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="primary" size="lg" className="flex-1" loading={carregando === true} disabled={carregando !== null} onClick={() => void decidir(true)} icon={<Check className="h-4 w-4" strokeWidth={2} />}>
          Aprovar orçamento
        </Button>
        <Button variant="secondary" size="lg" className="flex-1" loading={carregando === false} disabled={carregando !== null} onClick={() => void decidir(false)} icon={<X className="h-4 w-4" strokeWidth={2} />}>
          Recusar
        </Button>
      </div>
      {erro && (
        <p role="alert" className="mt-3 text-center text-[14px] text-erro-ink">
          {erro}
        </p>
      )}
    </div>
  );
}
