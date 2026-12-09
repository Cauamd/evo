"use client";

import { MessageCircle } from "lucide-react";
import { receiptPublicUrl, receiptWhatsAppMessage, whatsappShareLink } from "@evo/core";
import { Button } from "@/components/ui/Button";

/** Abre o WhatsApp com o link do comprovante pronto; a pessoa escolhe o contato e toca em enviar. */
export function WhatsAppButton({ code, companyName, number, totalCents, customerFirstName }: { code: string; companyName: string; number: number; totalCents: number; customerFirstName: string | null }) {
  const href = () =>
    whatsappShareLink(receiptWhatsAppMessage({ companyName, customerFirstName, number, totalCents, url: receiptPublicUrl(window.location.origin, code) }));
  return (
    <Button variant="secondary" icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />} onClick={() => window.open(href(), "_blank", "noopener,noreferrer")}>
      Enviar no WhatsApp
    </Button>
  );
}
