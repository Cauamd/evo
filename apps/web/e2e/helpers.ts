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

/** Dono de empresa nova cai no início guiado; pula para cair na primeira tela dos módulos. */
export async function pularInicioGuiado(page: Page) {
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
