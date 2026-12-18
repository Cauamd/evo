# Relatório do teste do app pelo cabo USB (15 a 17/12/2026)

Aparelho: Samsung SM-S721B, Android 17, fonte do sistema em 115%. Ferramentas: adb, `uiautomator dump`, logcat e Metro pelo cabo (`adb reverse`). Plano: `docs/plano-teste-app-usb.md`.

## O que foi achado

| ID | Tipo | O que | Estado |
|----|------|-------|--------|
| B1 | Bug | Deslogado, o app abria em "Meu site" e nenhum botão parecia responder. O `Stack` de `apps/mobile/src/app/_layout.tsx` listava só parte das telas. As da Fase 4 (site, marca, suporte, cobranças, auditoria, importar, financeiro...) ficaram sem guarda, e `orcamentos` apontava para um arquivo que não existe. Sem `(tabs)`, o roteador caía em `/site`, e todo botão empurrava uma rota protegida que voltava na hora. Medido no aparelho: o `onPress` dispara, a rota vai a `/busca` e volta a `/site`. | Corrigido no PR #107. Deslogado, abre a tela de entrar. |
| B2 | Bug (reforço) | Uma folha (`Sheet`) fechando podia ficar montada se a animação fosse interrompida, deixando o fundo de tela cheia por cima da navegação. | Corrigido no PR #106 (`pointerEvents="none"` ao fechar e tempo de segurança). Não era a causa do B1. |
| P1 | Infra | O CI do GitHub Actions não inicia os jobs: "pagamentos falharam ou limite de gasto". Afeta os PRs #104 a #107 e a `main`. Não é falha de código. | **Pendente com o dono** (Settings → Billing). |
| D1 | Detalhe | O item do menu "DRE e fluxo de caixa" abre uma tela chamada "Financeiro". | Aberto. |

O bug do Caixa descrito pelo dono não se repetiu depois do B1: Mais → Caixa abre, mostra "Caixa fechado" em português, e campo, Buscar, Voltar e o botão voltar do Android respondem.

## O que foi verificado no aparelho (build de dev + Metro, `main` com #106 e #107)
- Entrada: tela de login aparece quando deslogado; login do dono funciona e leva ao Início com os indicadores.
- Menu Mais: abre e fecha; as 18 telas abrem sem erro na tela e sem erro no logcat: Produtos, Estoque, Compras, Orçamentos, Funil, Caixa, Fornecedores, Resumo, Relatório de compras, A receber, Cobranças, Contas a pagar, Conciliação ("Abra no computador"), DRE e fluxo de caixa, Usuários e convites, Meu site, Suporte, Configurações, Implantação ("Abra no computador"), Módulos, Importar planilha, Registro de alterações, Histórico de alterações, Planos.
- Busca e voltar funcionam depois de abrir telas pelo Mais.

## O que não foi feito (pendências)
- **Empresa de teste "Evo QA" não foi criada.** O teste foi feito na empresa ativa "Evo", só abrindo e fechando telas. Nada foi gravado: nenhum caixa aberto, venda, cliente ou ajuste de estoque.
- Roteiro V2 a V20 com gravação de dados (vender em até 3 toques, cancelar venda, contagem de estoque, câmera do código de barras, orçamentos, importação, fila offline em modo avião, Deluxe com permissões) depende da empresa de teste.
- Repetição de abrir e fechar folhas (menu (+), conta, Mais) 5 vezes seguidas: o roteiro automático dessincronizou e o cabo caiu antes de repetir; **não conta como verificado**.
- Fonte em 115% e alvos de toque de 44 px: não conferidos tela a tela.
- Build `preview` final na EAS e conferência sem Metro: não gerado.
- O arquivo `apps/mobile/.env.local` (fora do git) ainda aponta para o projeto EVO de produção para o Metro. Original: `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` com a chave local. Devolver ao terminar.

## Como testar (passo a passo)
1. Cabo USB, depuração USB ligada, aparelho desbloqueado. `adb devices` deve listar o aparelho.
2. `adb reverse tcp:8081 tcp:8081`; em `apps/mobile`: `node ../../node_modules/expo/bin/cli start --dev-client`.
3. Abrir o app "Evo (dev)" por `exp+evo://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081` (o esquema `evo://` é do app e não do dev client).
4. Entrar, criar "Evo QA", ligar todos os módulos e seguir `docs/teste-app.md`.

## Riscos
- #104 a #107 foram mesclados sem CI (por causa da cobrança). A verificação foi typecheck e eslint locais e teste no aparelho.
- O app de dev e o antigo (`com.evo.app`) continuam instalados; o antigo é anterior ao #104 e pode ser desinstalado.
