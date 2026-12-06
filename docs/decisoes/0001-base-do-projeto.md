# 0001 — Base do projeto Evo

Data: 06/12/2026

## Contexto
O PDF manda reaproveitar um projeto parecido (banco e backend) e o frontend pronto. Código novo só onde faltar.

## Decisão
- Projeto reaproveitado: Sobrou (Expo + Supabase). O Evo vira um repositório novo em `Evo/`, a partir de cópia do Sobrou; o Sobrou original pode ser descartado (autorizado pelo dono do produto).
- Frontend pronto: `Cauamd/evo-sistema` (só web, Next.js). O app Expo reaproveita os hooks de dados e o design (tokens).
- App móvel: Expo desde a Fase 0, junto com a web.
- Supabase: projeto novo e separado do Sobrou, na região mais próxima do Brasil (sa-east-1, São Paulo). Confirmar na criação do projeto remoto.

## Alternativas descartadas
Misturar com o Sobrou em produção; PWA primeiro.
