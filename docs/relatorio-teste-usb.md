# Relatório do teste do app pelo cabo USB (15 a 17/12/2026)

Aparelho: Samsung SM-S721B, Android 17, fonte do sistema em 115%. Ferramentas: adb, `uiautomator dump`, logcat e Metro pelo cabo (`adb reverse`). Plano: `docs/plano-teste-app-usb.md`.

## O que foi achado

| ID | Tipo | O que | Estado |
|----|------|-------|--------|
| B1 | Bug | Deslogado, o app abria em "Meu site" e nenhum botão parecia responder. O `Stack` de `apps/mobile/src/app/_layout.tsx` não listava 19 telas da Fase 4, que ficaram sem guarda de login; sem `(tabs)`, o roteador caía em `/site` e cada botão empurrava uma rota protegida que voltava na hora. | Corrigido no PR #107. |
| B2 | Bug (reforço) | Uma folha (`Sheet`) fechando podia ficar montada se a animação fosse interrompida, deixando um fundo de tela cheia por cima da navegação. | Corrigido no PR #106. Não era a causa do B1. |
| B3 | Bug | Alvos de toque abaixo de 44 dp: o NativeWind usa 1 rem = 14 px, então `h-11` saía com 38,5 dp (chips, apagar, quantidade) e `h-12` com 42 dp (voltar, buscar, avisos, conta, botões). | Corrigido no PR #109 (spacing 11 = 44 px, 12 = 48 px). Medido: 115 px e 126 px. |
| D2 | Detalhe | O seletor de itens do orçamento tinha `FlatList` dentro do `ScrollView` do `Sheet` (aviso "VirtualizedLists should never be nested"). | Corrigido no PR #110. |
| P1 | Infra | O CI do GitHub Actions não inicia os jobs ("pagamentos falharam ou limite de gasto"; falham em 4 a 9 s). Afeta os PRs #104 a #110. | **Pendente com o dono** (Settings → Billing). |
| D1 | Detalhe | O item do menu "DRE e fluxo de caixa" abre uma tela chamada "Financeiro". | Aberto (decisão de texto do dono). |
| P2 | Produto | O fechamento de caixa com diferença (faltaram R$ 5,00), a sangria e o suprimento não aparecem em "Registro de alterações". | Pergunta ao dono: devem ser auditados? |
| P3 | Produto | A tela Fornecedores só lista; cadastrar e editar só existe dentro de "Nova compra". | Pergunta ao dono. |
| P4 | Produto | Com "Bloquear a venda sem estoque", o item sem saldo entra no carrinho e só é recusado ao confirmar (a mensagem é clara). | Pergunta ao dono: bloquear já no toque? |
| P5 | Detalhe | Avisos de sucesso (venda registrada, "1 item ajustado") ficam na tela até sair dela. | Mantido: decisão de design anterior (D8). |
| P6 | Produto | No plano Pro o Caixa pergunta "Quanto tem na gaveta" e responde "Bateu certinho", mas o banco só guarda a contagem no nível avançado (`close_cash_session`); em `cash_sessions` o `counted_cents` fica nulo. O valor digitado se perde sem aviso. | Pergunta ao dono: esconder o campo no Pro ou guardar a contagem? |
| P7 | Produto | Com o seletor de unidade em "Todas", a lista da venda mostra o estoque somado das unidades (ex.: 6 un.), mas a venda baixa só da unidade principal (7 para 6). | Pergunta ao dono: mostrar o saldo da unidade principal em "Todas"? |
| D3 | Dev | O botão flutuante "Tools" do dev client cobre o botão da conta; o `LogBox` cobre "Salvar como rascunho" no orçamento. | Só na build de desenvolvimento. |

## O que foi verificado no aparelho (build de dev + Metro, empresa de teste "Evo QA")
Aparelho: Samsung SM-S721B, Android 17, fonte 115%. Tudo conferido também no banco, filtrado pela empresa de teste.

- **Entrada e folhas:** login; menu Mais, (+) e conta abrem e fecham em 5 ciclos seguidos, com e sem "Remover animações"; as 24 telas do Mais abrem sem erro.
- **Caixa:** abrir com R$ 100,00, sangria R$ 20,00, suprimento R$ 50,00 (esperado R$ 130,00), fechar contando R$ 125,00 ("Faltaram R$ 5,00"); `cash_sessions` e `cash_entries` batem.
- **Vendas:** venda em dinheiro em 3 toques com baixa de estoque, cancelamento com estorno, fiado com recebimento parcial, venda off-line em modo avião (subiu sozinha, 1 venda só), regra "Bloquear a venda sem estoque" (recusou e não gravou).
- **Estoque:** contagem (8 para 7, ajuste −1 com confirmação), aviso de estoque acabando leva ao Estoque. O leitor de código de barras abre e fecha sem erro (com a permissão de câmera dada pelo dono); a leitura de um código real não foi testada.
- **Clientes, funil, histórico:** cadastro com validação, histórico (compras, total gasto, fiado), mover etapa do funil (`in_progress`).
- **Compras e contas:** compra com custo médio e cancelamento, conta a pagar criada e paga, importação de CSV (2 prontas, 2 recusadas com motivo).
- **Números:** Resumo (vendido R$ 30, entrou R$ 24, fiado R$ 6, lucro R$ 13) e DRE (receita R$ 30, custo R$ 17, contas a pagar R$ 30, lucro líquido −R$ 17, caixa do dia −R$ 6) conferem.
- **Deluxe:** unidades (seletor aparece com 2 unidades; a venda e a baixa de estoque ficam na unidade escolhida), cobranças e lembretes (estados vazios úteis; Asaas se liga na web), plano exibido (Planos · Deluxe), módulos (12 de 12), usuários e convites (validação de e-mail).
- **Outros:** auditoria, configurações, suporte (validação), busca (clientes, produtos e vazio), avisos.

## O que foi verificado no app final (EAS `preview`, `br.com.evo.app` v0.1.0, sem Metro)
Build gerada do commit `c010044` e instalada pelo cabo. Mesma empresa de teste "Evo QA".

- **Abertura deslogado:** o app abre na tela de entrada, sem travar (era o cenário do bug B1). Esqueci a senha, Criar conta e voltar respondem; "Entrar" vazio mostra a validação.
- **Caixa (plano Pro, liberado só para o teste):** abrir com R$ 50,00, suprimento R$ 20,00 (esperado R$ 70,00), sangria R$ 10,00 (esperado R$ 60,00), fechar contando R$ 60,00. O banco confere (abertura 5000, esperado 6000, fechado), exceto o achado P6.
- **Venda:** nova venda em dinheiro (Produto QA 1, R$ 10,00); estoque da unidade principal 7 para 6 no banco.
- **Menu Mais (plano Essencial):** Produtos, Estoque, Compras, Orçamentos, Funil, Caixa, Fornecedores, Resumo, Relatório de compras, A receber, Usuários e convites, Suporte, Configurações, Módulos, Importar planilha, Registro de alterações, Planos e Avisos abrem com os dados certos. Contas a pagar e "DRE e fluxo de caixa" levam à tela de Planos, como esperado no Essencial.
- **Log do aparelho:** nenhum erro de `ReactNativeJS` nem `AndroidRuntime` durante a varredura.

## O que não foi feito
- **Meu painel** (só aparece para funcionário, não dono): precisa de uma segunda conta de funcionário.
- **Permissões por pessoa** (tela Acesso): idem; convite real enviaria e-mail.
- **Marca, site, conciliação, implantação:** o app mostra "Abra no computador", como a regra pede; a edição é na web.
- **WhatsApp** (enviar orçamento, cobrar, lembretes): abre o WhatsApp pessoal; não testado de propósito.
- **Recuperar senha e criar conta:** enviam e-mail; não testados.
- **Leitura de um código de barras real.**
- No app final, não foram refeitas as telas que dependem de plano maior (Contas a pagar, DRE, Cobranças, Meu site) nem o fluxo completo de orçamento; elas passaram no teste com o app de desenvolvimento.

## Como testar (passo a passo)
1. Cabo USB, depuração USB ligada, aparelho desbloqueado. `adb devices` deve listar o aparelho.
2. Em `apps/mobile/.env.local`, apontar para o projeto de teste. `adb reverse tcp:8081 tcp:8081`; em `apps/mobile`: `node ../../node_modules/expo/bin/cli start --dev-client`.
3. Abrir o app "Evo (dev)" por `exp+evo://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081` (o esquema `evo://` é do app, não do dev client).
4. Criar uma empresa de teste pelo app, ligar os módulos e seguir `docs/teste-app.md`. Os módulos de plano maior (Caixa, Contagem, Deluxe) só gravam com o plano liberado.
5. **Antes de qualquer toque, confirmar que o aparelho está desbloqueado.** Com a tela bloqueada, um toque no canto inferior direito abre a câmera.

## Riscos
- #104 a #111 entram sem CI (cobrança do GitHub). A verificação foi typecheck e eslint locais e teste no aparelho.
- O plano da empresa de teste foi alterado no banco durante o teste e devolvido para Essencial no fim. A empresa "Evo QA" e a unidade "Filial QA" são dados de teste; apagá-las é decisão do dono.
