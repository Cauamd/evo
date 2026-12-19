"use client";

import { usePermissions } from "@evo/data";

/** Esconde custo e lucro (valores, colunas, gráficos e exportações). O banco já não manda esses números para quem não pode ver. */
export const useCanSeeCost = () => usePermissions().can("see_costs");
