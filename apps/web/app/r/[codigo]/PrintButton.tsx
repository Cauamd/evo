"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Abre a janela de impressão do navegador; lá a pessoa escolhe "Salvar como PDF". */
export function PrintButton() {
  return (
    <Button variant="secondary" icon={<Printer className="h-4 w-4" strokeWidth={1.75} />} onClick={() => window.print()}>
      Baixar PDF
    </Button>
  );
}
