import { AbraNoComputador } from '@/ui/casca/AbraNoComputador';

/** Conciliação de extrato: só na web (ADR 0029). */
export default function Conciliacao() {
  return (
    <AbraNoComputador
      titulo="Conciliação"
      texto="A conciliação usa o arquivo do extrato do banco (OFX ou CSV) e uma tabela larga. Entre no Evo pelo computador, em Financeiro → Conciliação."
    />
  );
}
