# Roteiro de teste do app (aparelho Android)

Cada PR do app acrescenta aqui o roteiro das telas que mexeu (`plano-app-visual.md`). Teste em **aparelho real** com o build de desenvolvimento do EAS (`eas build --profile development --platform android`). O Expo web só serve para conferir layout, não gesto, teclado, háptica, biometria nem câmera.

Marque ao testar: **OK**, **Falhou** (diga a tela e o passo) ou **Não testado**.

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
