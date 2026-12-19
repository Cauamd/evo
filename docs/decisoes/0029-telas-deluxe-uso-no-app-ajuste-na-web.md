# 0029 — Telas Deluxe: uso no app, ajuste na web

> Substituído pelo ADR 0036: essas telas agora funcionam completas no app.

Data: 13/12/2026

## Contexto
A regra do projeto é que toda função funciona na web e no app (exceto `/admin`). Algumas telas do plano Deluxe são pesadas para o celular: importar extrato OFX/CSV, editar o site e editar a marca.

## Decisão
- **No app e na web:** Cobranças (criar, ver, lembrete `wa.me`), DRE e fluxo de caixa (consulta), Meu painel, escolha da unidade, Suporte e a marca aplicada às telas.
- **Só na web:** Conciliação, editor do site, editor da marca e Implantação. No app esses itens aparecem no menu e abrem uma tela "Abra no computador" com o endereço da web.
- Cadastro de despesa recorrente e transferência de estoque entre unidades também ficam só na web.

## Consequências
- Exceção registrada no `CLAUDE.md`. O banco e as permissões valem igual nas duas pontas.
