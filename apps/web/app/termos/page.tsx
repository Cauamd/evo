import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Termos de Uso · Evo" };

export default function TermosPage() {
  return <LegalPage title="Termos de Uso" />;
}
