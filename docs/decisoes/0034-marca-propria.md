# 0034 — Marca própria (Deluxe)

Data: 14/12/2026 · Fase 4, T9 · Status: aceita

## Contexto
O protótipo (`referencia/evo-sistema`, commit 30ecbef) guardava a marca no navegador. No Evo real ela precisa valer para a equipe toda, no app e nas páginas públicas (recibo e orçamento), e só com o plano Deluxe.

## Decisão
- A marca fica em `companies.brand` (jsonb): cor principal e secundária, tema (`evo|claro|escuro`), fonte, cantos, densidade, nome do negócio e dados do recibo (documento, endereço, telefone, rodapé, agradecimento). Vazio = padrão Evo.
- Grava só por `set_company_brand` (dono, `can_write`, `plan_allows(company, 'marca-propria')`, validação de formato e tamanho, registro `brand.update`). `reset_company_brand` volta ao padrão e vale mesmo fora do plano.
- O logo continua em `companies.logo_url` (bucket `company-logos`, só o dono envia, já existia desde a Fase 1). O editor recorta em quadrado e envia um PNG de 256×256.
- Contraste AA garantido em `packages/core/src/brand.ts`: a cor escolhida é escurecida ou clareada até 4,5:1 com o texto (aviso na tela quando acontece). O coral do botão principal e o cubo do logo Evo nunca mudam.
- Web: `BrandProvider` escreve as variáveis CSS no `<html>`; um script no `<head>` aplica o cache antes da primeira pintura (sem piscar), exceto em entrada, páginas públicas e `/admin`. Tema e densidade por `data-theme`/`data-density`.
- Páginas públicas recebem só a marca pública (`company_public_brand`, não chamável direto) dentro de `public_receipt` e `public_quote`; fora do plano vem `null`.
- App: usa o logo e o nome no início e a cor da marca no botão secundário; o editor fica na web ("Abra no computador", ADR 0029).
- Fora do plano (ou depois de rebaixar), o sistema volta ao padrão Evo sem apagar a marca salva.

## Consequências
- Fontes da marca são de sistema (serifada e arredondada), sem baixar fontes pagas.
- O e-mail com a marca fica para quando houver envio de e-mail (Resend pendente desde a Fase 3).
