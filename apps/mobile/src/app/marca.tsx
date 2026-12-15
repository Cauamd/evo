import { AbraNoComputador } from '@/ui/casca/AbraNoComputador';

/** Marca própria: o app usa as cores e o logo, o ajuste é na web (ADR 0029). */
export default function Marca() {
  return (
    <AbraNoComputador
      titulo="Marca própria"
      texto="Logo, cores, fonte e dados do recibo são ajustados com a prévia ao lado. Entre no Evo pelo computador, no menu da sua conta → Perfil e marca. O app usa o que você salvar lá."
    />
  );
}
