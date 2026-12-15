# Roteiro de teste do app (aparelho Android)

Cada PR do app acrescenta aqui o roteiro das telas que mexeu (`plano-app-visual.md`). Teste em **aparelho real** com o build de desenvolvimento do EAS (`eas build --profile development --platform android`). O Expo web só serve para conferir layout, não gesto, teclado, háptica, biometria nem câmera.

Marque ao testar: **OK**, **Falhou** (diga a tela e o passo) ou **Não testado**.

## Antes de gerar os builds: variáveis na EAS
O build de desenvolvimento lê o `apps/mobile/.env.local`. Os builds `preview` e `production` rodam na nuvem da EAS e **não** enxergam esse arquivo: as três variáveis abaixo precisam existir lá, uma vez por perfil (valores do projeto Supabase de produção, os mesmos da Vercel). Nunca coloque a chave `service_role` aqui.

| Variável | O que é |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Endereço do projeto Supabase (https) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chave publishable do Supabase |
| `EXPO_PUBLIC_WEB_URL` | Endereço do sistema web, sem barra no fim (links de comprovante e Termos) |

```powershell
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --visibility plaintext
```
Repita para as outras duas variáveis (a chave publishable pode ser `sensitive`). Confira com `eas env:list --environment production`.

O build `development` agora usa o pacote `com.evo.app.dev` e o nome "Evo (dev)": ele instala **ao lado** do app final, sem trocar um pelo outro.

## V1 Fundação visual

Pré-requisito: build novo, porque `react-native-svg` tem código nativo.

1. **Splash e fontes.** Abra o app do zero. A splash fica até o texto estar pronto; ao abrir, o texto não "pula" de fonte.
2. **Galeria.** Na tela inicial, role até o fim e toque em **Galeria do novo visual (dev)**. (Só existe em build de desenvolvimento; em produção a rota volta para a tela inicial.)
3. **Tipografia.** Cada linha aparece com tamanho diferente; `num` e `dado` em fonte de números (IBM Plex Mono) e `R$ 12.345,67` alinhado.
4. **Ícones.** Quatro ícones de linha (casa, sacola, pessoas, sino) nítidos, sem borrão, e o botão coral redondo com o ✓.
5. **Botões.** O botão coral "Nova venda" ocupa a largura toda e tem sombra laranja. Toque em **Carregando**: vira círculo girando e não responde a novo toque. "Desabilitado" fica apagado e não responde.
6. **Campos.** Toque em "Nome do cliente": borda lavanda e teclado aparecem, e o campo não fica escondido pelo teclado ao rolar. "E-mail" mostra o erro em vermelho. "Telefone" abre o teclado numérico.
7. **Preço de venda.** Digite `1`, `2`, `5`, `0`: o campo mostra `0,01`, `0,12`, `1,25`, `12,50`. Apague tudo e volte a vazio.
8. **Quantidade.** `−` para em 1, `+` para em 50, e dá para digitar um número. Apagar o número e sair do campo volta para 1.
9. **Chips.** Tocar troca o chip ativo (fundo índigo). Alvo de toque confortável com o polegar.
10. **Esqueleto.** Os dois cartões e a barra pulsam suavemente. Com "remover animações" ligado nas configurações do Android, ficam parados.
11. **Vazio e erro.** Mensagens em português; o botão "Tentar de novo" está visível.
12. **Texto grande.** Em Configurações do Android, aumente o tamanho da fonte para o máximo e volte à galeria: nenhum texto fica cortado nem sobrepõe outro.
13. **App inteiro continua igual.** Entrar, abrir Vendas, Produtos e Clientes: as telas atuais aparecem como antes (ainda são as antigas, escuras).

## V2 Casca (abas, (+), folhas, Page)

Pré-requisito: build novo (entram `expo-haptics` e `react-native-keyboard-controller`, ambos com código nativo). **Este é o teste que libera o V3.**

**Abas e navegação**
1. Depois do login, aparece a barra inferior: Início, Vendas, (+) coral elevado, Clientes, Mais. O (+) fica acima da barra, centralizado, e o **toque na parte que sobe acima da barra funciona**.
2. Toque em Vendas e Clientes: troca de aba sem recarregar. Cada toque dá uma vibração leve (some se o aparelho estiver no silencioso total).
3. Em Vendas, abra uma venda e volte: volta para a aba, e a barra continua lá. Nas telas de detalhe e formulário (nova venda, produto, cliente) a barra **não** aparece.
4. Com o módulo **Vendas** ou **Clientes** desligado (Mais, Módulos), a aba some e o (+) continua no centro.

**Botão (+)**
5. Abre a folha "Criar" subindo com mola. Mostra só o que dá para fazer: sem módulo, em modo só leitura (assinatura vencida) ou sem permissão (funcionário não cria produto nem compra), o atalho não aparece.
6. Toque em "Nova venda": a folha fecha e abre a tela de venda.

**Folhas (Criar, Mais, Conta)**
7. Arraste a folha para baixo (por qualquer lugar da alça e do título): fecha. Arraste só um pouco e solte: volta para cima.
8. Toque no fundo escuro: fecha. Toque no X: fecha.
9. **Botão voltar do Android** com a folha aberta: fecha só a folha (não sai da tela). Com a folha fechada, volta normalmente.
10. Abra "Mais": os módulos ligados aparecem em grade de 3 colunas. Dono vê também Contas a pagar, Usuários e convites, Módulos e Planos; funcionário não. "Sair da conta" sai.
11. Em "Mais", toque em Produtos: abre a lista e o voltar leva à aba onde estava.

**Page (tela de teste)**
12. Na tela inicial, role até o fim, abra **Galeria do novo visual (dev)** e toque em **Testar a casca (Page)**.
13. Ao rolar, o título grande diminui e some, e o título pequeno aparece no topo. A busca **gruda** no alto da folha lavanda. A barra "Total / Nova venda" fica fixa no pé.
14. Toque na busca e digite: o teclado não cobre o campo nem a barra fixa.
15. Sino mostra o número de avisos novos (até 9+). O círculo com iniciais abre a folha da conta: troca de empresa, "Nova empresa ou convites" e sair.

**Não pode ter mudado**
16. Início, Vendas e Clientes têm o mesmo conteúdo de antes (continuam no visual escuro antigo até o V3, V4 e V5). A fila de vendas sem internet e o bloqueio por digital continuam funcionando.
17. Link de recuperação de senha (`evo://`) e login: abrem as mesmas telas de antes.
18. Com "remover animações" ligado no Android: as folhas abrem e fecham sem movimento.

**Não está neste PR (de propósito):** o botão de busca no topo (entra no V9 com a tela de busca) e o conteúdo novo das telas.

## V3 Início

Pré-requisito: build novo (entra `expo-linear-gradient`, código nativo).

1. Abra o app: saudação "Bom dia/Boa tarde/Boa noite, <nome>" no topo escuro, nome da empresa e botão do mês.
2. O primeiro indicador (degradê escuro) mostra o arrecadado do mês e a variação sobre o mês anterior (↑ verde ou ↓ vermelha). Arraste para o lado: os outros indicadores (ano, a receber, a pagar, clientes, estoque baixo) aparecem e o carrossel encaixa.
3. Funcionário **não** vê lucro, "A pagar" nem custo. Dono vê.
4. "Ver quem deve", "Ver contas" e "Ver estoque" abrem as telas certas.
5. Toque no botão do mês: abre a folha com duas rodas (mês e ano). Role e toque em Pronto: os números e o gráfico mudam.
6. Gráfico "Vendas por mês": toque numa barra e o valor dela aparece em cima. Empresa sem vendas no ano mostra a mensagem em vez do gráfico.
7. "Mais vendidos no mês": barras horizontais com valor.
8. Faixa de teste grátis/vencimento aparece só quando faz sentido. Aviso de vendas esperando internet continua aparecendo (desligue a internet e faça uma venda para ver).
9. Módulo Painel desligado: mensagem explicando, com botão "Ver módulos" só para o dono.
10. Sem internet/erro do servidor: cartão com "Tentar de novo".
11. Empresa nova (dono): aparece "Vamos configurar sua empresa" e "Primeiros passos" com itens que riscam ao concluir.
12. Toque no cartão de avisos: abre Avisos. Bloqueio por digital continua na parte de baixo.
13. Com fonte do sistema no máximo: nada cortado.

## V4 Vendas

Sem dependência nativa nova (o V3 já trouxe tudo). Os componentes novos (`Busca`, `Selo`, `Aviso`, `Linha`, `Deslizavel`, `Avatar`, `Interruptor`) e o `PageLista` (lista com título que encolhe) entram aqui e são usados nas próximas telas.

1. Aba **Vendas**: topo escuro com total vendido, número de vendas e botão "Nova venda" (some no modo só leitura). Chips Hoje, 7 dias e 30 dias trocam o período e o total.
2. Role a lista: o título grande encolhe e **a busca gruda** no alto da folha. Digite um nome ou número: a lista filtra. Nada encontrado mostra mensagem útil.
3. Puxe a lista para baixo: atualiza e reenvia vendas da fila.
4. Cada venda é um cartão (número, cliente, data, forma de pagamento, total). Cancelada fica apagada com o selo vermelho.
5. **Nova venda:** busque um produto, toque nele (+1) e use − e +. Escolha a forma de pagamento nos chips. Dinheiro mostra "Recebi" e o troco. O rodapé **sobe junto com o teclado** e não cobre o campo.
6. "Cliente (opcional)" abre uma folha cheia com a lista; "Cadastrar cliente novo" volta com o cliente já escolhido.
7. Confirmar volta para Vendas com o aviso verde "Venda #N registrada" (e troco).
8. **Modo avião:** faça uma venda sem internet. Aparece "Venda guardada no aparelho" e, em Vendas, o aviso amarelo com "Enviar agora". Volte a internet: sobe sozinha, sem duplicar (confira no web).
9. **Detalhe da venda:** itens, total, pagamento, fiado com "Receber". "Compartilhar comprovante" abre o compartilhamento. "Cancelar venda" (só dono ou quem pode) abre uma folha com o motivo; sem motivo mostra erro; confirmada, a venda fica cancelada e o estoque volta.
10. Funcionário sem permissão não vê "Cancelar venda".

## V5 Clientes

1. Aba **Clientes**: lista de cartões com avatar de iniciais, nome, telefone e (com funil ligado) a etapa. Busca fixa filtra por nome, telefone ou documento.
2. **Deslize um cliente para a direita** até passar da metade: abre a Nova venda **já com o cliente escolhido** (se o módulo Vendas estiver ligado e a assinatura em dia). Solte antes do limite: o cartão volta sem fazer nada.
3. **Deslize para a esquerda** (só dono): abre a folha "Excluir ...?". Em cliente **sem compras** exclui. Em cliente **com compras** a folha troca para "Inativar": ele some da lista e o histórico fica.
4. A lista rola normalmente na vertical mesmo com o gesto de deslizar (o gesto só pega no movimento para o lado).
5. Botão "Novo cliente" (some no modo só leitura). Formulário: nome, telefone com máscara, aviso de duplicidade em amarelo, e-mail, CPF/CNPJ, aniversário, tags, etapa do funil, CEP que preenche o endereço, anotações. O botão Salvar fica **fixo no pé e sobe com o teclado**.
6. "Cadastrar cliente novo" dentro da venda abre o formulário curto (nome e telefone) e volta para a venda com o cliente escolhido.
7. **Ficha do cliente:** avatar, WhatsApp, Editar, Registrar venda, indicadores (compras, total, ticket médio, última compra), dados, tags, mais comprados, anotações (salvar e apagar) e histórico de compras que abre a venda.
8. Funcionário vê tudo, cadastra e edita, mas não tem a ação de excluir.

## V6 Produtos e estoque

1. **Mais, Produtos:** chips Produtos, Insumos e Serviços trocam o tipo; busca fixa filtra por nome, código ou categoria. Cada cartão mostra preço, categoria, **barra do estoque** (verde, amarela ou vermelha conforme o mínimo), selo "Está acabando" ou "Sem estoque" e, **só para quem vê custo**, o lucro em R$ e %.
2. Funcionário sem permissão de editar: cartões não abrem o formulário e não aparece "Novo cadastro".
3. **Formulário:** unidade em chips; custo e preço em reais digitados como na maquininha; com custo e preço o aviso verde (ou vermelho se negativo) mostra **o lucro ao vivo**. Categoria nova é criada ao salvar. "Controlar estoque" liga/desliga os campos de quantidade e mínimo. Salvar fica fixo no pé e sobe com o teclado. Produto com ficha técnica mostra o custo calculado, só leitura.
4. "Inativar" tira o produto das vendas e mantém o histórico; "Reativar" volta.
5. **Mais, Estoque:** chips Todos, Acabando (n), Sem estoque (n); botões "O que repor" (com compras e custo) e "Contagem" (estoque avançado).
6. **Item do estoque:** saldo grande, histórico de movimentos com + verde e − vermelho. "Entrada" abre folha com quantidade e observação. "Ajustar" pede Tirar/Somar, quantidade, motivo e passa por uma **tela de confirmação** que mostra o saldo antes e depois.
7. Funcionário sem permissão de ajustar estoque não vê Entrada nem Ajustar.
8. **Contagem:** "Ler código de barras" pede permissão da câmera; lê um código e filtra o produto; sem câmera, busque pelo nome. Digite o contado nos itens e "Aplicar contagem" ajusta de uma vez e mostra quantos itens mudaram. (A leitura de código só vale testar no aparelho.)

## V7 Compras, fornecedores e contas

1. **Mais, Compras** (só quem vê custo): chips Compras e O que repor (com contagem). Cada compra mostra número, fornecedor, data, total e selo A caminho, A pagar, Paga ou Cancelada. **Deslize uma compra para a direita**: marca como paga na hora (some o aviso "A pagar" e o selo muda).
2. **O que repor:** itens no mínimo, com a quantidade sugerida. Tocar abre Registrar compra já com produto, quantidade e último fornecedor.
3. **Registrar compra:** fornecedor em chips (e "Novo fornecedor" ali mesmo), itens com produto do estoque, quantidade e valor em reais; forma de pagamento, parcelas no crédito, vencimento `dd/mm/aaaa`, "Já paguei" e "Já recebi a mercadoria" (com a prévia do custo médio). O **total fica fixo no pé com o botão** e sobe com o teclado.
4. **Detalhe da compra:** itens e totais. "Recebi a mercadoria" abre confirmação (atualizar custo); "Marcar como paga" alterna; "Cancelar compra" pede o motivo em folha.
5. **Fornecedores (tela nova, só consulta):** em Mais. Cartões que abrem e fecham; telefone, WhatsApp, links de pedido (abrem o navegador) e Compartilhar contato.
6. **A receber (fiado):** total e atrasado em cima; busca por cliente; cada cartão tem avatar, valor que falta e selo de vencimento. Receber: valor com o botão "Receber tudo", forma de pagamento e "Cobrar pelo WhatsApp".
7. **Contas a pagar** (dono, plano Completo): totais, lista por vencimento, **deslizar marca como paga**, tocar abre a confirmação (marcar ou desfazer), "Nova conta" abre folha. Fora do plano mostra o convite para ver os planos.

## V8 Funil e relatórios (telas novas no app)

Pré-requisito: build novo (entram `expo-sharing` e `expo-file-system`, código nativo).

1. **Funil** (Mais, com o módulo Funil ligado): chips Conversando, Em andamento e Finalizado, cada um com o **número de clientes**. A lista mostra os clientes da etapa, do mais antigo para o mais novo, com "Há N dias nesta etapa" (amarelo em Conversando a partir de 5 dias).
2. "Mover para…" abre uma folha com as três etapas (a atual fica desabilitada). Escolher move o cliente e o contador dos chips muda na hora. "WhatsApp" abre o app com a mensagem pronta. Tocar no nome abre a ficha.
3. Funcionário em modo só leitura (assinatura vencida) não vê "Mover para…". Com o funil desligado, a tela explica e não abre nada.
4. **Resumo de vendas** (Mais, Resumo): período em chips (Hoje, Este mês, 3 meses, Este ano); cartões de vendido, entrou, média, fiado e (só quem vê custo) lucro; barras por forma de pagamento e mais vendidos. Período sem venda mostra a mensagem vazia.
5. **Exportar planilha:** abre o Compartilhar do Android com um `.csv`. Abra no e-mail ou no Drive e depois no Excel/Sheets: acentos corretos, colunas separadas por ponto e vírgula, valores como `12,50`. Confira que os totais batem com a tela e com a planilha da web.
6. **Relatório de compras** (Mais, só quem vê custo): comprado, número de compras (e canceladas), já pago, em aberto, barras por fornecedor e a mesma exportação.
7. Funcionário sem permissão de ver custos não vê esse item no Mais e, se abrir o endereço, vê a mensagem de acesso.

## V9 Mais, busca, avisos, planos e gestão

1. **Busca:** a lupa no topo de qualquer tela abre "Buscar". Digite parte do nome, telefone (só números) ou código/categoria do produto: aparecem Clientes e Produtos (só dos módulos ligados). Tocar abre a ficha do cliente ou o produto. Sem resultado mostra a mensagem vazia.
2. **Mais:** os módulos ligados aparecem como atalhos; "Contas a pagar" em plano abaixo do Completo mostra "Plano Completo" e leva à tela de planos.
3. **Avisos:** deslize um aviso para a esquerda para remover; "Limpar tudo" remove todos; aparece a faixa "N avisos removidos" com **Desfazer** (traz de volta). "Marcar como lidos" zera o contador do sino. Tocar num aviso abre a tela relacionada.
4. **Planos:** carrossel dos quatro planos (arraste de lado; os pontos mostram onde está), chips Mensal/Anual mudam o preço, o plano atual vem marcado "Seu plano". "Quero o…" envia o pedido. Funcionário vê, mas só o dono consegue pedir.
5. **Módulos:** lista com chaves de liga/desliga; módulo com dependência fica travado e explica o porquê. Funcionário vê tudo travado.
6. **Equipe (dono):** convidar por e-mail, lista de quem acessa com avatar, "Remover" pede confirmação em folha, cancelar convite.
7. **Caixa:** valor esperado em destaque; abrir com troco, sangria, suprimento, fechar (confirma e mostra a diferença). **Orçamentos:** deslizar (ou tocar) abre o WhatsApp com o link.

## V10 Entrada (login, cadastro, recuperar senha, empresa, começar) e limpeza

1. **Entrar:** fundo escuro com degradê parado, marca "evo", título grande e campos de 48 px. O olho mostra/esconde a senha. Teclado aberto: o botão **Entrar continua visível** (a tela rola). Erro de senha aparece em português no aviso vermelho.
2. **Cadastro:** cinco campos, força da senha, caixa de aceite dos termos (alvo de 48 px); sem aceitar, mostra o erro. Conta criada sem sessão mostra o aviso para confirmar o e-mail.
3. **Esqueci a senha / Nova senha:** abrir o link do e-mail leva à tela de senha nova; link vencido mostra o aviso e "Pedir um link novo".
4. **Empresa (primeiro acesso):** convites pendentes em cartão, escolha do tipo de negócio em chips, "Criar empresa".
5. **Começar (dono):** três passos, título "Começar · passo N de 3", botão principal fixo no pé que sobe com o teclado, "Pular" no topo.
6. **Bloqueio por biometria:** com a biometria ligada, ao abrir o app (ou voltar depois de 30 s) aparece "Evo bloqueado" no novo visual e o pedido de digital/rosto; "Desbloquear" tenta de novo.
7. **Limpeza:** o kit antigo (`ui/kit`, `ui/primitives`, `TelaAuth`, `ui/assinatura`) foi removido; nenhuma tela usa mais Ionicons.
8. **Pendente do aparelho (gate do plano):** rodar V1 a V10 num Android real antes de distribuir o APK a testadores.

## V20 Deluxe (Fase 4)
Build `preview` novo com uma conta em teste grátis (vale como Deluxe) e um funcionário convidado com o perfil Vendedor. Fonte do sistema em 115%.

1. **Funcionário:** entre como Vendedor. O menu Mais não mostra Financeiro, Unidades nem custo, e o Início abre em **Meu painel**, com a meta, as tarefas e as vendas do mês. Marque uma tarefa como feita.
2. **Unidade:** como dono, toque no seletor de unidade no Início e escolha a segunda unidade (criada na web). A venda seguinte sai dessa unidade e o estoque baixa nela.
3. **DRE e fluxo:** em Mais → DRE e fluxo de caixa, o mês mostra o DRE e o fluxo, só para consulta. Não há botão de lançar despesa.
4. **Cobranças:** em Mais → Cobranças, com o Asaas conectado na web, crie um Pix para um cliente com fiado. O código copia e o link abre. Na aba **Lembretes**, o botão abre o WhatsApp com a mensagem pronta e o lembrete sai da fila.
5. **Telas do computador:** Conciliação, Marca e Implantação mostram "Abra no computador", sem quebrar a tela.
6. **Marca:** com cor e logo trocados na web, o app abre com a cor da empresa nos botões e o logo no topo.
7. **Meu site:** em Mais → Meu site, o link copia e abre, e Compartilhar funciona. Um contato mandado pela página aparece com "Responder no WhatsApp". Depois de "Marcar como lidos", o número some.
8. **Histórico:** em Mais → Histórico de alterações (dono), os filtros por tipo funcionam e cada alteração mostra o antes e o depois. Não há botão de voltar, que fica só na web.
9. **Suporte:** em Mais → Suporte, abra um chamado com assunto curto e veja o erro. Depois abra um válido com foto da galeria. A resposta dada no `/admin` aparece no chamado e no sino.
10. **Configurações → Meu perfil:**
    - troque o nome e o WhatsApp e salve;
    - em "Trocar senha", a senha atual errada marca o campo com "A senha atual não confere.";
    - com a senha certa, saia e entre com a senha nova;
    - os **Atalhos** levam a Cobranças, Histórico, Meu site, Implantação e Suporte.

## V19 Reteste das correções (`relatorio-teste-app.md`)
Build `preview` novo, mesmo aparelho, **fonte do sistema em 115%**. Cada linha é o passo que falhou no teste, com o que deve acontecer agora (PRs em `relatorio-correcoes-teste-app.md`).

**Bugs**
1. **B1:** num produto por unidade (un.), digite 1,5 na venda, no ajuste e na compra. É recusado ("só aceita quantidade inteira"). Em kg, 1,5 continua valendo.
2. **B2:** salve o produto com o nome vazio. A tela rola até o campo, ele fica marcado e o rodapé avisa o erro.
3. **B3/B4:** no Caixa, suprimento e sangria pedem valor e motivo, com textos certos. Na compra, o valor unitário vem selecionado e não soma dígitos (D16).
4. **B5:** o Registro de alterações mostra nomes de módulo e o ajuste de estoque em português ("Ligou o módulo Compras e fornecedores").
5. **B6:** no orçamento, o Stepper não perde a quantidade ao tocar + e −.
6. **B7:** aniversário do cliente, vencimento da conta e data da compra: digite 21051990 e aparece 21/05/1990. Datas impossíveis (31/04) são recusadas.
7. **B8:** contagem de estoque mostra a diferença ("de 10 para 9 un.") e pede confirmação antes de ajustar.
8. **B9/B10:** "Sair da conta" sai só deste aparelho. Com a sessão vencida, o app leva ao login, sem tela vazia.

**Detalhes**
9. **D1:** depois da meia-noite, o Início diz "Boa noite"; de manhã, "Bom dia" (igual à web).
10. **D2:** com o Dashboard desligado, depois da primeira venda, "Fazer a primeira venda" fica marcado.
11. **D4:** o Começar manda a planilha para Mais › Importar.
12. **D5/D11:** com o TalkBack, os botões não anunciam "ocupado" fora de hora; o Stepper diz "Diminuir a quantidade de …". "Pular" não encosta na borda.
13. **D6/D7:** não aparece mais "un.." com ponto duplo; o telefone no comprovante tem máscara.
14. **D8:** cancele a venda recém-feita: o aviso verde some.
15. **D9:** o Mais mostra "Usuários e convites"; "Equipe e folha" não aparece no app (D9, F3).
16. **D10:** em cliente, produto, orçamento e compra, o "próximo" do teclado vai ao campo seguinte. Voltar com algo digitado pergunta "Descartar o que você digitou?".
17. **D12/D14/D17:** a 115% e no máximo, os chips do Funil quebram linha, as abas não cortam e a nova venda com o teclado aberto esconde o rodapé.
18. **D15:** Começar, criar empresa, Configurações e Perfil do negócio mostram as mesmas 9 opções de "Tipo de negócio".
19. **D18:** com todos os produtos inativos, a lista diz "Nenhum produto ativo" e oferece "Mostrar inativos".
20. **D19/D22:** a planilha baixada se chama `evo-vendas.csv`; a importação diz "1 pronta". A Assinatura mostra "Teste grátis (tudo liberado)" uma vez; o orçamento se chama "Orçamento #1".
21. **D20:** o seletor de arquivo da importação mostra só planilhas (CSV).
22. **D21:** o Início diz "Vendido em dezembro" (o "Entrou" ainda não está no card).

**Funções**
23. **F1:** toque num orçamento aprovado: abre o detalhe com "Virar venda" (escolha o pagamento) e leva à venda criada.
24. **F2:** em Produtos, Clientes e Fornecedores, "Mostrar inativos (N)" mostra os inativos com selo e permite reativar.
25. **F4:** na nova venda, "Cliente" abre uma busca por nome, telefone ou documento.

**Decisões**
26. **P1:** um item de R$ 8,00 com custo de R$ 5,00 mostra lucro de 37,5% (margem sobre o preço), na web e no app.
27. **P2:** Contas a pagar lista as compras não pagas ("Compra #N · fornecedor") junto das contas lançadas. Marcar uma compra como paga reflete em Compras e no card "A pagar" do Dashboard.
28. **P3:** na venda no fiado aparece "Vence em" com a data de daqui a 30 dias; dá para mudar; uma data passada é recusada.

**Ainda precisa do dono:** convite de funcionário, conta descartável (cadastro e "Excluir minha conta"), excluir uma empresa de teste, venda sem internet (modo avião), câmera, biometria e "Esqueci a senha", WhatsApp para o próprio número.

## V18 Vocabulário do negócio e atalhos do perfil
1. **Vocabulário:** em Perfil do negócio (web ou app), escolher "Como chamar quem compra?" = Paciente (e o tipo "Beleza e saúde"). O menu da web, a barra de baixo e o Mais do app, o título da aba do navegador e o cartão do Início passam a dizer **Pacientes** e **Serviços**. Voltar para Cliente desfaz.
2. **Atalhos "Para o seu momento":** com o perfil respondido e o plano com **Dashboard completo**, o Início (app) e o Dashboard (web) mostram até 3 atalhos, um por dor marcada (estoque, lucro, cobrar, contatos, equipe), só dos módulos ligados. Em plano sem Dashboard completo, ou sem perfil respondido, a faixa não aparece.
## V17 Configurações (empresa, regras, assinatura, LGPD)
1. **Mais, Configurações** (todos veem; só o dono edita). Mostra os dados da empresa (nome, CPF/CNPJ, telefone, e-mail).
2. **Dono: Editar dados da empresa** abre a folha com os campos e máscaras; salvar atualiza o cartão. Funcionário não vê o botão. Com teste/assinatura vencido o botão fica desligado.
3. **Regras da empresa (dono):** "Venda sem estoque" (avisar ou bloquear, só com Estoque ligado) e os interruptores do que o funcionário pode fazer, incluindo **Dar desconto e mudar preço** (desligado por padrão). Conferir na web que a mudança aparece e que o funcionário sem a permissão não consegue mexer em preço nem desconto nas vendas e orçamentos.
4. **Assinatura:** plano atual, situação e **Ver planos**.
5. **Seus dados:** botões **Baixar clientes / produtos / vendas / compras** abrem o Compartilhar com o CSV (só dos módulos ligados).
6. **Excluir esta empresa (dono):** digitar `EXCLUIR` libera o botão **Agendar exclusão**. Depois aparece o aviso vermelho com a data (30 dias), o botão vira **Desfazer a exclusão da empresa** e vendas e cadastros ficam só para leitura. Desfazer volta ao normal.
7. **Excluir minha conta:** digitar `EXCLUIR MINHA CONTA`. Quem ainda é dono de uma empresa não agendada recebe o erro pedindo para excluir a empresa antes. Em conta sem empresa, a conta some e o app volta ao login.
## V16 Importar planilha (CSV)
1. **Mais, Importar planilha** (dono; aparece com Produtos ou Clientes ligado). Funcionário só vê o item se tiver a permissão de cadastrar produtos (ou se Clientes estiver ligado, para importar clientes).
2. **Modelo:** **Baixar o modelo (CSV)** abre o "Compartilhar" do Android com o arquivo `modelo-produtos.csv` ou `modelo-clientes.csv`.
3. **Escolher arquivo:** abre o seletor de arquivos do Android. Testar com: (a) o modelo preenchido; (b) um CSV salvo pelo Excel em português (com acentos); (c) um `.xlsx` (deve mostrar a mensagem para salvar como CSV); (d) um `.pdf` (deve recusar).
4. **Conferência:** mostra "N prontas · M com problema", lista até 8 linhas com problema e o motivo em português, colunas ignoradas e colunas obrigatórias que faltam. Mais de 2000 linhas pede para dividir.
5. **Importar:** o botão mostra a quantidade; depois aparece o aviso verde com quantos entraram e quantos já existiam. Conferir os itens em Produtos ou Clientes.
6. **Pendente do aparelho:** `.xlsx` direto no app não foi validado no motor do celular, por isso o app aceita só CSV (no navegador o `.xlsx` continua funcionando).
## V15 Registro de alterações (auditoria)
1. **Mais, Registro de alterações** (só o dono vê o item). Funcionário que abra a tela por link vê "Só o dono vê o registro".
2. **Lista:** cada linha traz a frase ("Fulano cancelou a venda 12…") e, embaixo, data, hora e quem fez. Puxar para baixo atualiza.
3. **Vazio útil:** empresa sem nada registrado mostra o texto sobre o que aparece ali. Sem internet, aparece o erro com **Tentar de novo**.
4. **Paginação:** com 50 ou mais registros, os botões **Mais antigas** e **Mais recentes** no pé trocam de página (Mais recentes desligado na primeira).
5. **Conferir contra a web:** cancelar uma venda de teste e ver a linha nova nas duas pontas.
## V14 Perfil do negócio (Bem-vindo)
1. **Dono, empresa nova:** no Início aparece o cartão **Conte sobre o seu negócio** (depois do cartão de configurar a empresa, se ele ainda aparecer). **Funcionário não vê** o cartão e, se abrir a tela, vê "Só o dono responde".
2. **Responder:** seis perguntas em chips de 44 px (o que faz, como vende, tamanho do time, o que mais pesa, como chamar quem compra). Escolher "Outro" mostra o campo "Conte em poucas palavras". Sem marcar nenhum jeito de vender, o erro aparece em português.
3. **Salvar e continuar** volta para o Início e o cartão some. Abrir de novo pela web mostra as mesmas respostas (e o contrário também).
4. **Teclado:** com o campo de texto aberto, o botão do pé continua visível.
## V13 Orçamentos: criar e editar
1. **Mais, Orçamentos:** botão **Novo orçamento** no alto da lista (some se a assinatura venceu). Tocar numa linha **rascunho, enviado ou vencido** abre a edição; aprovado ou pago envia o link pelo WhatsApp como antes. Deslizar para a direita continua mandando pelo WhatsApp.
2. **Novo orçamento:** escolher cliente (opcional), **Adicionar item** (busca por nome; tocar de novo no mesmo produto soma 1), mudar a quantidade com − e +, tirar item pela lixeira, escolher a validade (3, 7, 15 ou 30 dias) e escrever observações. O **total fixo no pé** acompanha as mudanças.
3. **Sem a permissão "Dar desconto e mudar preço" (funcionário):** preço e desconto aparecem só como texto e há o aviso para pedir a permissão ao dono. **Com a permissão (ou como dono):** aparecem os campos de preço unitário, desconto do item e desconto do total.
4. **Salvar como rascunho** volta para a lista e o orçamento aparece com o selo "Rascunho". **Salvar e enviar pelo WhatsApp** abre o WhatsApp com o link e deixa o orçamento como "Enviado".
5. **Editar** um orçamento enviado: os itens, a validade e as observações voltam preenchidos; ao salvar, o mesmo número é mantido.
6. **Erros:** sem itens, aparece "Adicione pelo menos um item ao orçamento."; funcionário sem permissão que tente mudar o preço por outro caminho recebe a mensagem do banco em português.
7. **Pendente do aparelho:** conferir o teclado sobre o campo de Observações e o recibo de toque (48 px) nos botões do pé.
