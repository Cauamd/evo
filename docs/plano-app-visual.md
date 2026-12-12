# Plano: app Evo no visual do evo-app

Status: **pronto para aprovação do dono do produto** (10/12/2026). Substitui a "Fase C" do `plano-app.md` e passa a ser a prioridade do app. O resto de `plano-app.md` (aparelho real, paridade de funções, APK interno) continua valendo, mas as funções que ainda faltam no app (fornecedores, funil, relatórios, busca, dashboard) **nascem já no visual novo**, para não serem feitas duas vezes.

Referência de design: `github.com/Cauamd/evo-app` (Next.js + Capacitor, dados em localStorage). Lido por inteiro nos componentes de casca, folhas, gráficos, dashboard e venda em passos. Decisões de base: ADR 0021 (continua Expo/NativeWind, sem Capacitor) e `plano-fase-3.md` T2/T3.

## O que muda para o usuário
Hoje o app é todo escuro, com uma pilha de telas e um menu de botões na tela inicial. No novo visual:
- **Casca escura (`#0a0b1e`) com folha lavanda (`#eaedfe`) de cantos de 28 px** onde fica o conteúdo, cards brancos, um único botão coral por tela.
- **Barra inferior** Início | Vendas | **(+)** coral elevado | Clientes | Mais, com háptica.
- (+) abre "Criar": nova venda, novo cliente, novo produto, nova compra. "Mais" abre a grade dos outros módulos.
- Título grande que encolhe ao rolar, busca, sino com contador e avatar no topo.
- Folhas inferiores (arrastar para fechar, botão voltar do Android fecha), deslizar nas linhas, gráficos, carrossel de indicadores, venda em passos com lucro ao vivo.

## O que já está igual (não refazer)
`packages/ui-tokens/tokens.json` tem as mesmas cores, raios e alvo de toque do protótipo (conferido valor a valor). A web usa Inter e IBM Plex Mono no lugar da Evo Sans, igual ao protótipo, então o app faz o mesmo. Fila offline, biometria, limites de plano, permissões, módulos e hooks de dados ficam como estão: o redesenho só troca a camada de tela.

## Diferenças que mudam o jeito de construir
1. **Fundo claro dentro das telas.** Os componentes de hoje (`ui/primitives`, `ui/kit`) assumem fundo escuro. A folha lavanda precisa de texto `ink`, cards brancos, campos claros. Por isso entra uma família de componentes nova ao lado da antiga, e a antiga só sai quando a última tela migrar.
2. **Abas.** Entra um grupo `(tabs)` do Expo Router com só `index`, `vendas/index` e `clientes/index`. O grupo não aparece na URL, então `/`, `/vendas` e `/clientes` continuam os mesmos. Detalhes, formulários e as outras telas ficam no Stack da raiz. `vendas/index.tsx` e `clientes/index.tsx` **mudam de pasta**, e é preciso conferir as rotas tipadas.
3. **Formulários são telas modais, não folhas.** No protótipo os formulários são folhas de altura total. No app eles já são rotas (`produtos/form`, `clientes/form`, `vendas/nova`). Ficam como rotas com `animation: 'slide_from_bottom'` e a aparência de folha de altura total: mantém link direto, voltar nativo e menos código. A `Sheet` serve para menus, seletores, confirmações e avisos.
4. **Sem fundo fluido (WebGL) no login.** O protótipo usa um campo fluido. No app seria Skia/GL, pesado em aparelho barato e fora do que foi aprovado. Entra um degradê estático nas telas de entrada.

## Mapa: componente do protótipo → Expo

| Protótipo (web) | No app | Observação |
|---|---|---|
| `Page` (título que encolhe, folha, sticky, hero, bottomBar) | `Page` com `Animated.ScrollView` do Reanimated | `stickyHeaderIndices` para a busca fixa; bottomBar absoluta acima da aba |
| `BottomNav` com (+) | `Tabs` do Expo Router com `tabBar` próprio | (+) e Mais não são rotas, abrem folhas |
| `Sheet` | `Sheet` própria (`Modal` + Reanimated + Gesture Handler) | Sem biblioteca nova. Alça, arrastar para fechar, `BackHandler`, rodapé acima do teclado |
| `SwipeRow` | `SwipeRow` com `Gesture.Pan` e Reanimated | Passou de 40% da largura dispara; botões equivalentes no detalhe (sem depender do gesto) |
| `Wheel`, `Picker`, `CreatableSelect` | `ScrollView` com `snapToInterval` de 48, e listas dentro de `Sheet` | Mês e ano, categoria, forma de pagamento |
| `Charts` (recharts) | Gráficos em `react-native-svg`: barras mensais, rosca, barras horizontais | O protótipo tem só 3 gráficos simples. Evita `gifted-charts` e Skia |
| lucide-react | `lucide-react-native` (+ `react-native-svg`) | `strokeWidth` 1.75. Substitui os Ionicons |
| framer-motion | Reanimated 4, respeitando "reduzir movimento" | Só `transform` e `opacity` |
| haptic (Capacitor) | `expo-haptics` | Trocar aba, concluir venda, soltar item |
| Tour, Checklist, SearchScreen | telas e folhas novas | Dependem dos módulos ativos e do plano |
| LockScreen, BiometricSettings | restilizar o `lib/biometria.tsx` que já existe | Tempos (imediato, 1, 5, 15 min) e 5 falhas: conferir o que já existe antes |
| `useBackLayer` | `BackHandler` com pilha de camadas | Folha aberta fecha primeiro, depois volta |

Dependências novas (todas gratuitas, já listadas no plano da Fase 3, menos `expo-linear-gradient`, que é do SDK do Expo e serve ao degradê dos cards): `lucide-react-native`, `react-native-svg`, `expo-haptics`, `expo-font` com `@expo-google-fonts/inter` e `@expo-google-fonts/ibm-plex-mono`, `expo-linear-gradient`, `react-native-keyboard-controller`. **Fora**: `@gorhom/bottom-sheet` e `react-native-gifted-charts` (previstos na Fase 3, mas não necessários). Cada biblioteca entra num PR próprio, depois de rodar em aparelho.

## Princípios
- Uma tarefa por branch e PR, Conventional Commits (`feat(app): ...`), `pnpm lint` e `pnpm typecheck` verdes, sem `any`.
- Regra de negócio fica no banco e em `packages/core`. Nenhuma tela nova chama o Supabase direto, só hooks de `packages/data`.
- Cada tela migrada mantém: carregamento, vazio útil e erro em português, alvo de toque de 44 px, perfil, módulo ativo e plano. Lucro e custo só para quem pode ver (ADR 0007).
- **Não troca nenhuma regra.** Onde o protótipo mostra algo que o Evo não tem (dados de exemplo em localStorage, plano "Pro" de 3 níveis), vale o Evo (4 planos, dados reais).
- Durante a migração o app mistura telas velhas e novas. Isso é aceitável em builds internos de teste; **nenhum APK vai a testadores com a mistura**, só depois de V10.
- Cada PR atualiza `docs/teste-app.md` com o roteiro das telas que mexeu.

## Tarefas (em ordem)

### V0 Preparação (pré-requisito)
- Commit do ajuste de rotas protegidas (`fix/app-rotas-protegidas`) e identificador `br.com.evo.app` no `app.json`.
- Copiar o protótipo para `referencia/evo-app` (sem `node_modules`, `.git` e `android/`).
- Build de desenvolvimento no EAS e app abrindo em **aparelho Android real** com login, venda e fila offline funcionando. Sem isso as bibliotecas de gesto e teclado não podem ser validadas.
- **Prints "antes"** de cada tela atual, no aparelho, para comparar no fim.
- Tamanho: pequeno. Depende de você (aparelho, conta Expo).

### V1 Fundação visual
- `tokens.json`: acrescentar escala tipográfica (`num` 40, `h1` 32, `h2` 26, `h3` 22, `h4` 18, corpo 16, legenda 13, tag mono 12), linhas (`line` e `lineLight`), sombras e o raio de 22. Os campos existentes não mudam, para a web não sofrer.
- Fontes Inter (400 a 700) e IBM Plex Mono via `expo-font`, com a splash segurada até carregar.
- Componentes novos em `apps/mobile/src/ui/`: `Texto` (variantes de tipografia), `Card`, `Botao` (coral, secundário, fantasma; alturas 44 e 56), `Campo` e `CampoMoeda` claros, `Chip`, `Stepper`, `Skeleton`, `Vazio`, `ErroTela`, `Icone` (lucide).
- Tela de galeria `/dev/kit`, só com `__DEV__`, para ver tudo no aparelho de uma vez.
- Tamanho: médio.

### V2 Casca
- `Page`, `(tabs)` com barra inferior, (+) com `QuickMenu`, `MoreMenu`, `Sheet`, ícones do topo (busca, sino, avatar), `BackHandler` em camadas, háptica.
- `QuickMenu` só mostra o que o módulo, o plano e o perfil permitem (hoje "Nova venda" some no modo só leitura, `useWritable`).
- Mover `index`, `vendas/index` e `clientes/index` para `(tabs)`; **as telas antigas ficam dentro da nova casca sem mudar por dentro** (com a folha lavanda atrás, elas ficam com texto claro sobre claro: por isso nesta tarefa elas ganham um `Page` com fundo escuro provisório, `tom="escuro"`, que some ao final).
- Tamanho: grande, é o PR mais arriscado. Teste em aparelho obrigatório: navegação entre abas, voltar do Android, folha com teclado.

### V3 Início (dashboard)
- Saudação por horário, `FaixaAssinatura`, carrossel de indicadores com `snapToInterval` (o próximo cartão aparece na borda), chips de mês e ano com seletor em roda, gráfico de barras faturamento × lucro, rosca por categoria, top 5, avisos, checklist de começo.
- Dados: `useDashboardMetrics`, `useSalesSummary`, `useBestCustomers`, `useNotifications`. Quem não vê custo não vê lucro. Módulos `dashboard` e `reports` e os recursos do plano controlam cada bloco.
- Tamanho: grande.

### V4 Vendas
- Lista em cards (data, cliente, itens, total, lucro só para quem pode), busca fixa e chips Hoje, 7 dias, Mês, Personalizado.
- **Nova venda em passos** (cliente, produtos, revisão com lucro ao vivo, confirmar) mantendo `fila-vendas`, id gerado no aparelho, desconto, forma de pagamento, fiado e limite do plano.
- Detalhe da venda, cancelar com confirmação, comprovante por link, a receber.
- Tamanho: grande. Teste: venda online, venda em modo avião e reenvio sem duplicar.

### V5 Clientes
- Lista com avatar de iniciais, busca, **deslizar** (direita: nova venda; esquerda: excluir com confirmação, respeitando a regra de não apagar o que tem movimento).
- Formulário (máscaras, CEP com ViaCEP como já é hoje), detalhe com histórico, anotações, tags, aviso de duplicidade e etapa do funil.
- Tamanho: médio.

### V6 Produtos e estoque
- Cards com categoria, estoque em barra e, para quem pode, custo e lucro em R$ e %. Formulário com **lucro ao vivo**, categoria criável, variações e ficha técnica.
- Estoque: saldo, movimentos, ajuste com motivo (confirmação), contagem com câmera.
- Tamanho: grande.

### V7 Compras, fornecedores e contas
- Compras (pendente, a caminho, paga), **deslizar para marcar como paga**, nova compra, receber.
- **Fornecedores (novo no app):** cards recolhíveis, link que abre o navegador, compartilhar.
- A receber e contas a pagar no mesmo estilo.
- Tamanho: médio.

### V8 Funil e relatórios (novos no app)
- **Funil:** abas fixas (Conversando, Em andamento, Finalizado) com contador, colunas em carrossel, **"Mover para…"** em cada cartão (`useSetCustomerStage`).
- **Relatórios de vendas e de compras:** período em chips, cards de resumo, gráficos, lista em cards, **CSV pelo Compartilhar** (`expo-sharing`, `expo-file-system`).
- Tamanho: médio a grande.

### V9 Mais, busca, avisos e configurações
- Folha "Mais": funil, produtos, fornecedores, compras, relatórios, caixa, orçamentos, equipe, contas a pagar, planos, configurações, sair. Item bloqueado pelo plano mostra o plano mínimo e leva para a tela de planos.
- **Busca global** em tela cheia (produtos, clientes, vendas).
- **Avisos** em folha: excluir um, "Limpar tudo" e "Desfazer" (já existe `dismissed_at` e RPC).
- **Planos:** carrossel de 4 planos com pontos; **Configurações:** perfil, empresa, módulos, equipe e convites, biometria, sair.
- Caixa, orçamentos, equipe e contagem existentes passam para a casca nova.
- Tamanho: grande.

### V10 Entrada, bloqueio e fechamento da migração
- `entrar`, `cadastro`, `recuperar`, `nova-senha`, `empresa`, `comecar`, `/bem-vindo`: mesma identidade, degradê estático, campos grandes.
- `LockScreen` e configurações de biometria no visual novo; conferir tempos de bloqueio e as 5 falhas.
- **Apagar** `ui/kit.tsx`, `ui/primitives.tsx` e o `tom="escuro"` provisório. Ícones Ionicons restantes saem.
- Tamanho: médio. **Depois deste PR o APK pode ir a testadores.**

### V11 Tour, checklist e funil com arrastar (opcional)
- Tour de primeiro uso e checklist de começo (alguns passos dependem do módulo ativo).
- Funil: segurar e arrastar o cartão entre colunas, só se o "Mover para…" mostrar que falta.
- Tamanho: médio. Pode ficar para depois sem atrasar a distribuição.

### V12 Acabamento e relatório
- Acessibilidade: rótulos, alvos de 44 px, contraste AA (conferir `text-lav-suave` com transparência sobre `surface-1`), "reduzir movimento", leitor de tela nas folhas e abas.
- Desempenho em aparelho de entrada: rolagem de listas longas (`FlatList`), animações a 60 fps, tempo de abertura.
- **Comparação final de prints** (antes × depois × protótipo).
- `docs/relatorio-app-visual.md`: entregue, como testar passo a passo, pendências e riscos. Parada para revisão.

## Verificação
- Por PR: `pnpm lint` e `pnpm typecheck` (o CI já roda os dois em todos os pacotes, app incluído, via turbo). O que o CI não faz é gerar o bundle do app; no V1 entra um passo `expo export --platform android` no CI para pegar import quebrado e rota tipada errada, sem custo de serviço.
- Layout rápido no Expo web (`react-native-web`, largura 390): confere estrutura, cores e textos contra o protótipo aberto ao lado. **Não vale para** gesto, teclado, háptica, biometria e câmera.
- Aparelho Android real, com o roteiro de `docs/teste-app.md`: abas, voltar do Android, folha com teclado, deslizar, carrossel, venda online e em modo avião, biometria, câmera.
- Prints no aparelho por `adb exec-out screencap`, mesmas telas dos prints "antes" do V0.

## Riscos
- **V2 é a peça central.** Se as abas, a `Sheet` ou o título animado ficarem ruins em aparelho barato, todas as telas herdam. Por isso vem antes das telas e só avança com teste em aparelho.
- Stack nova (Expo 58, React Native 0.88, Reanimated 4, React Compiler experimental): se algum gesto ou animação quebrar, o `reactCompiler` é desligado e o motivo vai para uma ADR.
- Teclado dentro de folha e de formulário em tela cheia é a causa mais comum de falha em Android; `react-native-keyboard-controller` entra no V2 e é testado ali.
- Mistura de telas velhas e novas entre V2 e V10: aceitável só em build interno.
- 34 telas para migrar. Se faltar tempo, a ordem V3 a V9 já entrega primeiro o que o dono usa todo dia (início, vendas, clientes, produtos).
- Biometria e câmera só se testam em aparelho real, e quem testa é o dono.

## Não entra
Fundo fluido em WebGL, PWA e service worker, Capacitor, iOS e lojas (continua só Android interno), notificação push, mudar regra de negócio, plano de 3 níveis do protótipo.

## O que preciso de você
- **V0:** um celular Android com depuração USB (ou me diga se prefere emulador do Android Studio) e uma conta Expo gratuita.
- **V2, V4, V10:** rodar o roteiro de teste no aparelho e mandar prints ou descrever o que travou.
- Confirmar que **nenhum APK vai a testadores com a migração pela metade** (só depois do V10). Se quiser um beta antes, a ordem muda.
