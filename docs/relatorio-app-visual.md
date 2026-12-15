# Relatório: app Evo no visual do evo-app

Plano: `docs/plano-app-visual.md` (branch `docs/app-plano`). Referência de design: protótipo `evo-app` (Cauamd/evo-app). Escopo: só o app Android interno, sem lojas e sem iOS, sem regra de negócio nova.

## O que foi entregue

Todas as telas do app foram refeitas no novo visual (casca escura + folha lavanda de 28 px, cartões brancos, um botão coral por tela, barra de abas Início | Vendas | (+) | Clientes | Mais, título que encolhe ao rolar, folhas de baixo, deslizar nas linhas). A biblioteca de componentes nova está em `apps/mobile/src/ui/evo/` e a casca em `apps/mobile/src/ui/casca/`. O kit antigo (`ui/kit`, `ui/primitives`, `TelaAuth`, `ui/assinatura`) foi apagado.

| Tarefa | Branch | Conteúdo |
|---|---|---|
| Plano | `docs/app-plano` | plano e decisões |
| Correção | `fix/app-rotas-protegidas` | rotas protegidas por empresa |
| V0 | `chore/app-v0-preparacao` | preparação |
| V1 | `feat/app-v1-fundacao` | tokens, fontes, componentes base, NativeWind |
| V2 | `feat/app-v2-casca` | casca, barra de abas, menu (+), Mais, conta, faixa de plano |
| V3 | `feat/app-v3-inicio` | Início |
| V4 | `feat/app-v4-vendas` | lista, nova venda, detalhe |
| V5 | `feat/app-v5-clientes` | lista com deslizar, formulário, ficha |
| V6 | `feat/app-v6-produtos` | produtos, estoque, ficha de estoque, contagem |
| V7 | `feat/app-v7-compras` | compras, fornecedores (tela nova, só consulta), a receber, contas a pagar |
| V8 | `feat/app-v8-funil-relatorios` | funil (novo no app), relatório de vendas, relatório de compras, CSV pelo Compartilhar |
| V9 | `feat/app-v9-mais-busca` | busca global, avisos com desfazer, planos em carrossel, módulos, equipe, caixa, orçamentos |
| V10 | `feat/app-v10-entrada` | entrar, cadastro, recuperar e nova senha, empresa, começar, bloqueio por biometria, limpeza do kit |
| V12 | `feat/app-v12-acabamento` | este relatório |

As branches são **empilhadas**: cada uma nasce da anterior. Para entregar, faça o merge na ordem da tabela (ou abra um PR só, a partir de `feat/app-v12-acabamento`). Nada foi enviado ao GitHub nem tem PR aberto.

## O que NÃO foi feito (e por quê)

- **V11 (opcional):** tour guiado, checklist de início e arrastar cartões do funil. Ficou de fora de propósito. O funil usa abas por etapa e "Mover para…" (mais seguro em tela pequena).
- **Tela única de Configurações:** não criada. Perfil, empresa e sair continuam na folha da conta; módulos e equipe têm tela própria.
- **Colunas do funil em carrossel:** trocadas por abas com contador (desvio do plano, registrado no commit do V8).
- **Fotos de "antes e depois" (V12):** não tiradas: não há aparelho nem emulador nesta máquina.

## Verificação feita (e o que não foi)

Feito, em cada tarefa e no final: `tsc` sem erros, `eslint` sem erros, `expo export --platform android` gera o bundle; no monorepo `pnpm lint`, `pnpm typecheck` e `pnpm test` verdes (sem alterar o `packages/core`). Varredura de código: todo botão tocável tem `accessibilityRole`, todo campo tem rótulo.

**Não foi validado em aparelho nenhum.** Tudo que depende do aparelho é teste pendente, e o plano proíbe distribuir o APK a testadores antes disso:

- gestos (deslizar linhas, arrastar folhas), teclado subindo o botão do pé (`react-native-keyboard-controller`), haptics;
- área de toque do (+) central e dos alvos de 44 px;
- câmera/código de barras, biometria, abrir WhatsApp e o Compartilhar do Android (CSV);
- desempenho em Android modesto (listas longas, animações do título e do Reanimated);
- contraste e leitura de tela (TalkBack) reais.

Roteiro passo a passo: `docs/teste-app.md` (um bloco por tarefa, V1 a V10).

## Como testar

1. Defina `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` e `EXPO_PUBLIC_WEB_URL` (`apps/mobile/.env.local`).
2. **Gere um build novo** (EAS ou `expo run:android`): entraram módulos nativos (`expo-linear-gradient`, `expo-haptics`, `react-native-keyboard-controller`, `react-native-svg`, `expo-sharing`, `expo-file-system`). O Expo Go antigo ou um APK antigo não servem.
3. Siga `docs/teste-app.md` num Android de tela pequena (360 px) e num maior.

## Pendências que dependem de você

- Um Android real ou emulador; conta Expo/EAS para o build; as variáveis acima.
- As fotos "antes" (do app antigo) para comparação.
- Aprovar a ordem de merge e abrir os PRs.

## Riscos

- **Conflito provável** em `apps/mobile/src/app/_layout.tsx` entre `fix/app-rotas-protegidas` e as branches seguintes; resolver no merge.
- Pilha de 13 branches: um PR gigante é difícil de revisar; prefira mesclar em ordem, uma por vez.
- Fontes (Inter e IBM Plex Mono) carregam no início; se faltar rede/ativo, o app mostra a tela de carregando até terminar.
- A exportação CSV usa BOM + ponto e vírgula (como a web); conferir abertura no Excel do celular de um testador.
