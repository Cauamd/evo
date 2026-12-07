import { FUNNEL_STAGES, type FunnelStage } from "@evo/core";

export const stageLabel = (s: FunnelStage) => FUNNEL_STAGES.find((x) => x.value === s)?.label ?? s;
export const stageTone = (s: FunnelStage) => (s === "done" ? "sucesso" : s === "in_progress" ? "lavanda" : "indigo") as "sucesso" | "lavanda" | "indigo";

/** Colunas do funil: cor e descrição só de tela. */
export const STAGE_COLUMNS: {
  id: FunnelStage;
  label: string;
  description: string;
  color: string;
}[] = FUNNEL_STAGES.map((s) => ({
  id: s.value,
  label: s.label,
  description: s.value === "talking" ? "Primeiro contato e orçamento" : s.value === "in_progress" ? "Pedido combinado, falta fechar" : "Venda fechada",
  color: s.value === "talking" ? "#363B6C" : s.value === "in_progress" ? "#A8A3E3" : "#5FD3A0",
}));
