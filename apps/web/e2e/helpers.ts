import { expect, type Browser, type Page } from "@playwright/test";

// Rodam contra o Supabase local (supabase start com Mailpit e `supabase functions serve`).
// Os e-mails são lidos no Mailpit (http://127.0.0.1:54324), como a pessoa faria na caixa de entrada.
/** Depois de entrar: a primeira tela dos módulos ligados (nas contas novas, Vendas). */
export const APP_URL = /\/(vendas|clientes|produtos|dashboard)(\?|$|\/)/;

const mailpit = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";

export const SENHA = "senha-boa-123";
export const unique = (prefixo = "e2e") => `${prefixo}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@teste.dev`;

export async function linkDoEmail(para: string, assunto?: RegExp): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const busca = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:${para}`)}`);
    const { messages } = (await busca.json()) as { messages: { ID: string; Subject: string }[] };
    const msg = messages.find((m) => !assunto || assunto.test(m.Subject));
    if (msg) {
      const corpo = (await (await fetch(`${mailpit}/api/v1/message/${msg.ID}`)).json()) as { HTML: string };
      const m = corpo.HTML.match(/href="([^"]+)"/);
      if (m?.[1]) return m[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Nenhum e-mail chegou para ${para}`);
}

/** Cadastro pela tela. Termina em /empresa (primeiro acesso, sem empresa ainda). */
export async function cadastrar(page: Page, email: string, nome = "Maria Souza") {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(nome);
  await page.getByLabel(/negócio/i).fill("Loja da Maria");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel(/telefone|whatsapp/i).fill("14991121573");
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /criar minha conta/i }).click();
  await expect(page).toHaveURL(/\/(empresa|dashboard)/, { timeout: 20_000 });
}

export async function criarEmpresa(page: Page, nome: string) {
  await expect(page).toHaveURL(/\/empresa/, { timeout: 20_000 });
  await page.getByLabel("Nome da empresa").fill(nome);
  await page.getByRole("button", { name: /criar empresa/i }).click();
  await pularInicioGuiado(page);
  await fecharTour(page);
}

/** Dono de empresa nova cai nas perguntas sobre o negócio e depois no início guiado; pula os dois. */
export async function pularInicioGuiado(page: Page) {
  await expect(page).toHaveURL(/\/bem-vindo/, { timeout: 20_000 });
  await page.getByRole("button", { name: /pular por agora/i }).click();
  await expect(page).toHaveURL(/\/comecar/, { timeout: 20_000 });
  await page.getByRole("button", { name: /pular por agora/i }).click();
  await expect(page).toHaveURL(APP_URL, { timeout: 20_000 });
}

/** O tour de boas-vindas abre por cima do painel na conta nova; fecha para não bloquear os cliques. */
export async function fecharTour(page: Page) {
  if (!/\/dashboard/.test(page.url())) return; // o tour só abre no Dashboard
  const tour = page.getByRole("dialog", { name: /tour de boas-vindas/i });
  if (await tour.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await page.keyboard.press("Escape");
    await expect(tour).toBeHidden();
  }
}

/** Conta nova com empresa criada, pronta no painel. */
export async function contaComEmpresa(page: Page, email: string, empresa: string, nome?: string) {
  await cadastrar(page, email, nome);
  await criarEmpresa(page, empresa);
}

export async function entrar(page: Page, email: string, senha = SENHA) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: /^entrar$/i }).click();
}

export async function limparSessao(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
}

export async function novaPagina(browser: Browser) {
  const context = await browser.newContext({ locale: "pt-BR", viewport: { width: 1280, height: 800 } });
  return context.newPage();
}

export async function abrirMenuDaConta(page: Page) {
  await page.getByRole("button", { name: /menu da conta/i }).click();
}

// Chave de serviço do Supabase LOCAL (a padrão da CLI; no CI vem de `supabase status`). Nunca a de produção.
const SERVICE_LOCAL =
  process.env.E2E_SERVICE_ROLE_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";
const API_LOCAL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";

/** Cria um usuário da equipe do Evo (app_metadata.role = evo_admin), já confirmado. */
export async function criarAdminEvo(email: string) {
  const r = await fetch(`${API_LOCAL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SERVICE_LOCAL, Authorization: `Bearer ${SERVICE_LOCAL}` },
    body: JSON.stringify({ email, password: SENHA, email_confirm: true, app_metadata: { role: "evo_admin" }, user_metadata: { name: "Equipe Evo" } }),
  });
  if (!r.ok) throw new Error(`Não criou o admin: ${r.status} ${await r.text()}`);
}

/** Código TOTP (RFC 6238, SHA-1, 6 dígitos, 30 s) a partir da chave base32 que o app autenticador leria. */
export function codigoTotp(segredo: string, agora = Date.now()): string {
  const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of segredo.replace(/=+$/, "").toUpperCase()) bits += alfabeto.indexOf(ch).toString(2).padStart(5, "0");
  const chave = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(agora / 30_000)));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const hmac = (require("node:crypto") as typeof import("node:crypto")).createHmac("sha1", chave).update(contador).digest();
  const o = hmac[hmac.length - 1]! & 0xf;
  const n = ((hmac[o]! & 0x7f) << 24) | (hmac[o + 1]! << 16) | (hmac[o + 2]! << 8) | hmac[o + 3]!;
  return String(n % 1_000_000).padStart(6, "0");
}

/** Vence o teste grátis de uma empresa do Supabase LOCAL (acha pelo nome). */
export async function vencerTeste(nomeEmpresa: string) {
  const h = { "Content-Type": "application/json", apikey: SERVICE_LOCAL, Authorization: `Bearer ${SERVICE_LOCAL}` };
  const r = await fetch(`${API_LOCAL}/rest/v1/companies?name=eq.${encodeURIComponent(nomeEmpresa)}&select=id`, { headers: h });
  const [empresa] = (await r.json()) as { id: string }[];
  if (!empresa) throw new Error(`Empresa não encontrada: ${nomeEmpresa}`);
  const p = await fetch(`${API_LOCAL}/rest/v1/subscriptions?company_id=eq.${empresa.id}`, {
    method: "PATCH",
    headers: h,
    body: JSON.stringify({ trial_ends_at: "2000-01-01" }),
  });
  if (!p.ok) throw new Error(`Não venceu o teste: ${p.status} ${await p.text()}`);
}

/** Liga um módulo pela tela de Configurações (os de F3, como Caixa e Equipe, nascem desligados). */
export async function ligarModulo(page: Page, nome: string) {
  await page.goto("/configuracoes");
  const chave = page.getByRole("switch", { name: new RegExp(`^${nome}:`) });
  if ((await chave.getAttribute("aria-checked", { timeout: 15_000 })) !== "true") {
    await chave.click();
    await expect(chave).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });
  }
}
