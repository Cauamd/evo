# 0023 — IP do orçamento, valor da assinatura e cabeçalhos de segurança

Data: 12/12/2026

## Contexto
A vistoria achou que o RPC público `decide_quote` aceitava o IP que o chamador mandasse (a trilha de auditoria da aprovação podia ser falsificada por qualquer pessoa com o link), que `subscriptions.price_cents` e `notes` eram legíveis por qualquer membro da empresa e que o site não mandava cabeçalhos de segurança.

## Decisão
- **Orçamento**: `decide_quote(p_code, p_approve, p_ip, p_server_key)`. O IP só vale se `p_server_key` bater com o segredo `quote_decide_key` do Supabase Vault. O servidor do site (ação em `apps/web/app/o/[codigo]/actions.ts`) lê o IP do cabeçalho `x-real-ip` da Vercel e manda a chave, guardada na variável `QUOTE_DECIDE_KEY` (só servidor, nunca `NEXT_PUBLIC`). Sem chave válida, o IP é gravado como "não verificado". Não usamos `service_role` na web.
- **Assinatura**: o cliente só lê as colunas sem `price_cents` e `notes`. O valor continua em `my_subscription`, só para o dono.
- **Endereços de retorno do Auth**: sai o curinga `https://*.vercel.app/**`; entram `https://evo.vercel.app/**` e `https://evo-*-ch-ina.vercel.app/**` (projeto `evo`, time `ch-ina`). A troca no painel do Supabase de produção é feita pelo dono.
- **Cabeçalhos** (`next.config.ts`): `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` (`no-referrer` em `/r`, `/o` e `/recibo`) e `Permissions-Policy` mínima.

## Para ativar em produção (dono)
1. Criar um valor aleatório longo e gravá-lo no Vault (`select vault.create_secret('<valor>', 'quote_decide_key');`) e na Vercel como `QUOTE_DECIDE_KEY`.
2. Trocar os endereços de retorno no painel do Supabase (Authentication, URL Configuration).
