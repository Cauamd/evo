# 0036 — Telas do evo-app no celular, ligadas ao backend real

Data: 19/12/2026

## Contexto
O `evo-app` (Next.js com Capacitor, dados simulados no aparelho) avançou em relação ao que já tinha sido refeito em Expo. O visual e os fluxos novos vieram para `apps/mobile`; o backend daqui continua sendo a fonte da verdade.

## Decisão
- O app segue em **Expo** (ADR 0021). Nenhuma biblioteca nova: gestos, gráficos, folhas e arrastar usam o que já estava instalado.
- **Substitui o ADR 0029**: Conciliação, Perfil e marca, Implantação, DRE com despesas, Unidades e Backup e histórico agora funcionam completos no app. Só `/admin` e o editor antigo de página continuam apenas na web.
- O que o ADR 0035 decidiu para a web vale no app: **simulações não vieram**, o login tem duas portas para a mesma conta, Meu site é um pedido pelo WhatsApp, excluir é cancelar ou inativar, e o lucro % é margem (ADR 0026).
- **Telas que só existiam aqui ficaram**: orçamentos, contas a pagar, A receber, importar, registro de alterações, contagem de estoque, módulos, convites e fila de vendas sem internet.
- Tour, primeiros passos recolhidos e rascunho do pedido de página ficam só no aparelho. Os primeiros passos são marcados pelo que existe no banco.

## Diferenças conhecidas em relação à origem
- Backup cifrado com senha continua na web: o aparelho não tem a cifra necessária sem biblioteca nova. No app dá para baixar as cópias diárias.
- Os relatórios saem em planilha e texto. PDF no app pede biblioteca nova.
- Formas de pagamento são fixas no banco, por isso não há cadastro delas.

## Consequências
- Nenhuma migration nova: o app usa as funções criadas no ADR 0035.
- A web só muda onde o código é compartilhado (`packages/core`): nome "Transferência" no histórico do estoque e motivo do ajuste em português no histórico de alterações.
