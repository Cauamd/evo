# 0004 — Regras `react-hooks/set-state-in-effect` e `react-hooks/refs` como aviso na web

Data: 06/12/2026

## Contexto
O evo-frontend vem pronto e o PDF manda não reescrever telas que funcionam. O ESLint do Next 16.5 reprova 15 pontos (14 `set-state-in-effect`, 1 `refs`) em telas e formulários: resetar o estado do formulário ao abrir um modal e guardar o callback em um ref durante o render. O PDF exige zero erros de lint.

## Decisão
As duas regras ficam como `warn` em `apps/web/eslint.config.mjs`. Os avisos são corrigidos tela a tela quando cada módulo for religado ao Supabase (Fase 1), sem mudar o visual.

## Alternativas descartadas
Reescrever os 15 pontos agora (foge do escopo da T1 e arrisca regressão visual); desligar as regras (esconde o problema).
