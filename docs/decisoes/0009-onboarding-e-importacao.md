# 0009 — Início guiado e importação por planilha

Data: 07/12/2026

## Contexto
A Fase 1 pede onboarding guiado (segmento, módulos, primeiros produtos) e importação por planilha CSV/XLSX de clientes, produtos e saldo inicial. O dono precisa sair do zero e fazer a primeira venda no mesmo dia.

## Decisão
- **Início guiado** em `/comecar` (web) e `comecar` (app): dados da empresa (nome, CPF/CNPJ, segmento, contato e logo na web), módulos e primeiros cadastros. Só o dono vê. Concluir ou pular chama `finish_onboarding(company)`, que grava `settings.onboarded_at` uma vez. Enquanto não houver essa marca, a tela inicial leva o dono para o início guiado.
- **Não há recomendação de módulos por segmento.** O PDF não define a regra; o dono liga o que quiser (padrão da criação da empresa).
- **A planilha é lida no navegador**: `papaparse` para CSV (detecta `;` ou `,`, tenta UTF-8 e cai para Windows-1252) e `read-excel-file` para XLSX (sem dependências nativas, lê em Web Worker). As duas são carregadas sob demanda, só na tela de importação. Descartamos a SheetJS (`xlsx`) porque a versão no npm está parada com vulnerabilidades conhecidas e a atual só sai pelo CDN deles.
- **Regras puras no `@evo/core`** (`importacao.ts`): reconhece colunas por nome e apelidos sem acento, converte valores brasileiros (59,90; 1.234,50; 21/05/1990) e valida cada linha com os mesmos esquemas dos formulários. A pessoa vê a prévia com o número da linha do Excel e o motivo de cada problema antes de enviar.
- **`import_rows(company, kind, rows)`** valida de novo no banco, linha a linha, dentro de subtransações: uma linha ruim volta em `errors` e não derruba as outras. Duplicados são pulados, nunca sobrescritos (produto: mesmo tipo e nome; cliente: mesmo telefone ou CPF/CNPJ). Categorias que não existem são criadas. O saldo inicial vira movimento `initial` com `ref_type = 'import'`. Limite de 2.000 linhas por chamada. Produtos exigem `edit_products`; clientes, só o módulo ligado.
- **Logo** no bucket público `company-logos` (até 2 MB), só o dono envia, troca ou apaga.
- **No app não há importação**: escolher e ler planilha no celular é ruim de usar. O app indica fazer pela web.

## Alternativas descartadas
Ler a planilha numa Edge Function (mais um serviço e upload do arquivo inteiro, sem ganho); atualizar duplicados (risco de apagar dado bom sem a pessoa perceber); `xlsx`/SheetJS (ver acima).
