# Plano do app Evo (Expo): aparelho real, paridade com a web e visual novo

Status: **pronto para execução, a partir da aprovação do dono do produto** (10/12/2026). As três perguntas em aberto foram fechadas pela recomendação do plano (ver "Decisões fechadas"); o dono pode vetar qualquer uma.

Escopo: `apps/mobile` (Expo/Expo Router/NativeWind). Não cria função nova de produto: leva ao celular o que a web já faz, prova que funciona em aparelho e só então refaz o visual.

## Ponto de partida (verificado no código em 10/12/2026)
- 34 telas em `apps/mobile/src/app`, Stack escuro, sem abas. Cobre produtos, estoque, clientes, vendas (com fila offline e id gerado no aparelho, ADR 0008), fiado, compras, resumo, avisos, módulos, equipe, caixa, orçamentos (lista e envio), contas a pagar, planos, contagem com câmera e bloqueio por digital ou rosto.
- **Nunca rodou em aparelho.** Passou em typecheck, lint e Expo web. `"test"` do app é `echo sem testes`. O CI roda lint e typecheck do app (via turbo), mas não gera o bundle dele.
- O redesenho (T2/T3 do `plano-fase-3.md`, ADR 0021) **não foi feito**.
- `fix/app-rotas-protegidas` tem uma mudança sem commit em `_layout.tsx`: registra caixa, orçamentos, pagar, planos e contagem dentro de `Stack.Protected`.
- A referência de design `referencia/evo-app` citada no `CLAUDE.md` não está no repositório. O protótipo é `github.com/Cauamd/evo-app` (Next.js + Capacitor, dados em localStorage, 7,5 MB). Foi lido, não copiado.

## Decisões do dono (10/12/2026)
| Tema | Decisão |
|---|---|
| Ordem | **1º aparelho real, 2º paridade de funções, 3º redesenho visual** |
| Distribuição | **Só Android interno** (APK pelo EAS). Sem Google Play, sem App Store, sem iOS |
| Referência de design | `https://github.com/Cauamd/evo-app` |
| Visual | Continua Expo/NativeWind com os tokens de `packages/ui-tokens` (ADR 0021) |

## Paridade hoje (web × app)
| Função | Web | App | Plano |
|---|---|---|---|
| Produtos, estoque, clientes, vendas, fiado, compras | sim | sim | só corrigir o que o teste achar |
| Caixa, contas a pagar, equipe, planos, contagem | sim | sim | idem |
| Orçamentos | criar, enviar, aprovar, converter | só lista e envio | **B1** |
| Fornecedores | sim | não (só dentro de Compras) | **B2** |
| Funil de clientes | sim | não | **B3** |
| Relatórios de vendas e compras, CSV | sim | só `resumo` | **B4** |
| Dashboard completo e melhores clientes | sim | só hoje e mês | **B5** |
| Busca global | sim | não | **B6** |
| Perfil do negócio (`/bem-vindo`), configurações | sim | não | **B7** |
| Auditoria, exportação e exclusão de conta (LGPD) | sim | não | **B8** |
| Importação de planilha | sim | não | fora do app (fica na web, ver "Não entra") |
| Tour e checklist | sim | não | Fase C |

Hooks já prontos em `packages/data` para B1 a B5: `useSaveQuote`, `useDeclineQuote`, `useConvertQuote`, `useSuppliers`, `useSaveSupplier`, `useSetCustomerStage`, `usePurchasesSummary`, `useDashboardMetrics`, `useBestCustomers`. Não precisa de migration nova.

## Princípios
- Uma tarefa por branch e PR, Conventional Commits (`feat(app): ...`), `pnpm lint && pnpm typecheck` verdes. Sem `any`.
- Regra de negócio continua no banco e em `packages/core`. O app só liga hooks a telas.
- Cada tela nova tem carregamento, vazio útil e erro em português, alvo de toque de 44 px, respeita perfil, módulo ativo e plano.
- Cada tarefa acrescenta seu roteiro de teste em `docs/teste-app.md` (criado em A1) e termina com teste manual no aparelho.
- Nenhuma biblioteca fora das já aprovadas no plano da Fase 3 sem perguntar.

## Fase A: aparelho real (primeiro)

### A0 Fechar o que está pendente
- Commit do ajuste de rotas protegidas em `fix/app-rotas-protegidas` e PR.
- Trocar o identificador Android e o `bundleIdentifier` para `br.com.evo.app` no `app.json`.
- Copiar o protótipo para `referencia/evo-app` (sem `node_modules`, `.git` e `android/`), como o `CLAUDE.md` já diz. Vai num branch `docs/app-referencia`.

### A1 Build de desenvolvimento e roteiro de teste
- `eas build --profile development --platform android` (já existe em `eas.json`, com HTTP liberado só nesse perfil). Variáveis `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` e `EXPO_PUBLIC_WEB_URL` no EAS, apontando para o projeto EVO de produção ou para um de teste (decisão em "Perguntas").
- Criar `docs/teste-app.md` com o roteiro passo a passo: cadastro e criar empresa, recuperar senha (link `evo://` abre o app), produto, venda online, venda sem internet no modo avião e reenvio sem duplicar, estoque baixando, fiado e baixa, compra, caixa, orçamento por WhatsApp, limite do plano (aviso e atalho para planos), contagem com câmera, bloqueio por digital (liga, desliga, 5 falhas), funcionário sem custo nem cancelar venda, modo escuro, teclado cobrindo campos, botão voltar do Android.
- Resultado: lista de falhas com tela e passo, em `docs/teste-app.md`.

### A2 Correções do teste
- Um PR por grupo de falhas (navegação, teclado e safe area, fila offline, câmera/biometria, texto cortado em 360 px). Nada de função nova aqui.
- Validar o `reactCompiler` experimental e o Reanimated 4/worklets em aparelho; se algo quebrar, desligar o experimento e registrar em ADR.

### A3 Rede de proteção mínima
- O CI já roda lint e typecheck do app, mas não gera o bundle. Acrescentar ao `ci.yml` um `expo export --platform android` (sem custo de serviço novo).
- Teste automatizado de tela em aparelho (Maestro, Detox) **não entra** agora; ver "Decisões fechadas".

## Fase B: paridade de funções (depois de A2 sem falha grave)
Ordem pelo valor para quem vende. Cada item abre no menu só se o módulo e o plano permitirem.

- **B1 Orçamentos completos:** criar e editar (cliente, itens, desconto, validade de 7 dias), recusar, converter em venda, enviar por `wa.me`. Fecha a pendência do relatório da Fase 3.
- **B2 Fornecedores:** lista, cadastro, ativar e desativar, link para WhatsApp e site.
- **B3 Funil:** três colunas com contador e **"Mover para…"** em cada cliente (sem arrastar; o arrastar vem na Fase C).
- **B4 Relatórios de vendas e compras:** período, totais, lucro só para quem pode ver custo (ADR 0007) e **CSV pelo Compartilhar** (`expo-sharing` e `expo-file-system`, já aprovadas).
- **B5 Dashboard:** indicadores do mês, melhores clientes, gráfico simples de faturamento (primeiro versão com barras em View; gráfico de biblioteca só na Fase C).
- **B6 Busca global:** produtos, clientes e vendas na mesma tela.
- **B7 Perfil do negócio e configurações:** `/bem-vindo` depois do cadastro, vocabulário (`useVocab`), dados da empresa, permissões do funcionário (dono).
- **B8 Auditoria e LGPD:** lista de auditoria (dono), exportar dados e excluir conta pelo app.

## Fase C: redesenho visual
**Substituída por [plano-app-visual.md](plano-app-visual.md)** (10/12/2026), que passa a ser a prioridade do app e faz B2 a B6 já no visual novo. O texto abaixo fica só como resumo da primeira versão.

Segue T2 e T3 do `plano-fase-3.md` e a ADR 0021. Pontos que este plano acrescenta:
- **C1 Casca:** abas Expo Router `(tabs)` Início | Vendas | (+) | Clientes | Mais, `QuickMenu`, `MoreMenu` e `Page` (título que encolhe, folha lavanda de 28 px). **Primeiro com as telas atuais dentro**, para mexer em rotas uma vez só, e conferir os atalhos tipados do Expo.
- **C2 Componentes:** `Sheet` (bottom sheet), `SwipeRow`, `Picker`/`CreatableSelect`, háptica. Cada biblioteca nova (`@gorhom/bottom-sheet`, `lucide-react-native`, `react-native-gifted-charts`, `expo-haptics`, `react-native-keyboard-controller`) entra num PR próprio e **testa em aparelho antes da próxima**, por causa do Reanimated 4.
- **C3 Telas, uma por PR, em ordem:** início, vendas (nova venda em passos na folha, lucro ao vivo), clientes (deslizar), produtos, estoque, compras, receber, mais.
- **C4 Funil com arrastar, tour, checklist, tokens completos** em `packages/ui-tokens` (escala tipográfica, lav-clara, variantes "ink"), fontes Inter e IBM Plex Mono.
- Verificação visual: prints do app contra o protótipo com `scripts/shots-mobile.mjs` do `evo-app` adaptado.

## Fase D: distribuição Android interna
- **D1** Perfil `preview` do EAS gera o APK, com chave de assinatura gerenciada pelo EAS. Ícone e splash finais (já existem em `assets/images`).
- **D2** Guia de instalação para testadores (permitir fontes desconhecidas, link do build) em `docs/instalar-app.md`.
- **D3** Relatório do app: o que foi entregue, como testar na web e no aparelho, pendências e riscos, como pede o `CLAUDE.md`. Parada para revisão.
- Atualizações do app = gerar novo APK. Atualização sem reinstalar (`expo-updates`) é biblioteca nova e **não entra** sem aprovação.

## Não entra neste plano
Google Play, App Store e iOS; publicação em loja (exigiria contas pagas, política de privacidade e termos que o dono fornece); notificação push (os avisos continuam dentro do app); Mercado Pago e SMTP Resend (T14 e T15 da Fase 3, dependem de credenciais do dono); importação de planilha no celular; testes automatizados de tela em aparelho.

## O que preciso de você
- Um **celular Android** com depuração USB (modelo e versão do Android) e alguém para rodar o roteiro de A1.
- Conta **Expo** gratuita (EAS). O plano gratuito tem fila e limite mensal de builds; se estourar, aviso antes de qualquer coisa paga.
- Domínio de produção do web para `EXPO_PUBLIC_WEB_URL` (sem ele o link do comprovante sai errado).
- Colocar a referência `evo-app` no repositório (A0) ou autorizar que eu copie.

## Decisões fechadas (eram perguntas em aberto; vale a recomendação, o dono pode vetar)
1. **Identificador do app Android: `br.com.evo.app`**, igual ao protótipo, trocado em A0 (hoje o `app.json` usa `com.evo.app`). Depois do primeiro APK distribuído, trocar quebraria a atualização por cima do app instalado, então tem de ser antes.
2. **Backend dos testes de A1: projeto de produção com uma empresa de demonstração** (seed da demo). Não há Docker nem Supabase CLI local, e um segundo projeto Supabase pode ter custo.
3. **Testes de tela no app: só o roteiro manual** em `docs/teste-app.md`. Maestro fica para depois da Fase C, porque a casca muda e o teste seria refeito.

## Riscos
- O app nunca foi visto num aparelho: A1 pode achar falhas grandes (navegação, fila offline, teclado) e empurrar a Fase B.
- Stack nova (Expo 58, React Native 0.88, Reanimated 4, React Compiler): bibliotecas de folha e gráfico podem não funcionar juntas; por isso um PR por biblioteca.
- Biometria e câmera só se testam em aparelho real, e quem testa é o dono.
- Mudar para abas (Fase C) muda todas as rotas tipadas; por isso a casca entra antes das telas.
