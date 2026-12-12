import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Política de Privacidade · Evo" };

export default function PrivacidadePage() {
  return <LegalPage title="Política de Privacidade" />;
}
