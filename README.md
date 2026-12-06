# Evo

ERP modular para MEIs e pequenas empresas (web + app). Veja `CLAUDE.md` e `docs/`.

## Rodar
```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @evo/web dev      # web em http://localhost:3000
pnpm --filter @evo/mobile start # app (Expo)
```
Variáveis de ambiente: copie `.env.example` (nunca commite valores reais).
