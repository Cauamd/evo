# 0022 — Limites e abusos de conta

Data: 12/12/2026

## Contexto
A vistoria de 12/12/2026 mostrou três brechas no uso do plano gratuito: cada empresa nova ganhava 14 dias de Deluxe (dava para encadear testes sem fim), não havia teto de empresas por pessoa e o envio de convites não tinha limite (a Edge Function manda e-mail pelo Supabase Auth).

## Decisão
- **Teste grátis só na 1ª empresa** que a pessoa cria. As seguintes nascem `status 'active'`, `plan 'essencial'`, sem vencimento. A regra olha `companies.created_by`; quem apaga a 1ª empresa e cria outra não ganha novo teste (a empresa apagada some e o histórico não fica).
- **Até 5 empresas por pessoa**, contadas pelas associações de dono (`company_members.role = 'owner'`). A 6ª é recusada em `create_company` com erro `54000` e mensagem em português.
- **Convites**: 10 por hora por empresa e o mesmo e-mail no máximo a cada 10 minutos. A tabela `invite_sends` (RLS ligado, sem política, sem acesso do cliente) guarda os envios; o RPC `register_invite_send` (só dono) faz a conta e recusa com `54000`. A Edge Function `invite-staff` chama o RPC antes de enviar e responde 429 com a mensagem.
- Limites do plano e módulos fora do plano (ADR 0018) agora valem no banco: reativar produto ou cliente respeita o limite, usuários inativos não contam e módulo fora do plano lê, mas não grava (erro `53400` com a chave do módulo em `hint`).

## Consequências
- Quem tem mais de 5 empresas hoje continua com elas; só não cria novas.
- Os limites são regras de produto: mudar os números é uma migration nova.
