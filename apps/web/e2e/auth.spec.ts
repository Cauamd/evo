import { expect, test, type Page } from "@playwright/test";

// Rodam contra o Supabase local (supabase start, com o Mailpit ligado). O e-mail de recuperação é lido
// no Mailpit (http://127.0.0.1:54324), como a pessoa faria na caixa de entrada.
const mailpit = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";

async function linkDoEmail(para: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const busca = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:${para}`)}`);
    const { messages } = (await busca.json()) as { messages: { ID: string }[] };
    if (messages[0]) {
      const msg = (await (await fetch(`${mailpit}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string };
      const m = msg.HTML.match(/href="([^"]+)"/);
      if (m?.[1]) return m[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Nenhum e-mail chegou para ${para}`);
}

const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}@teste.dev`;
const SENHA = "senha-boa-123";

async function criarConta(page: Page, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill("Maria Souza");
  await page.getByLabel(/negócio/i).fill("Loja da Maria");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel(/telefone|whatsapp/i).fill("14991121573");
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /criar minha conta/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
}

async function sair(page: Page) {
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
}

test("cadastro cria a conta, mantém a sessão ao recarregar e entra no painel", async ({ page }) => {
  await criarConta(page, unique());
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard/);
});

test("login com senha certa entra e com senha errada mostra o erro em português", async ({ page }) => {
  const email = unique();
  await criarConta(page, email);
  await sair(page);

  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-errada-999");
  await page.getByRole("button", { name: /^entrar$/i }).click();
  await expect(page.getByText(/E-mail ou senha incorretos/)).toBeVisible();

  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: /^entrar$/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
});

test("sem sessão, uma tela do sistema manda para o login", async ({ page }) => {
  await page.goto("/vendas");
  await expect(page).toHaveURL(/\/login\?voltar=%2Fvendas/);
});

test("recuperação de senha: link do e-mail leva à senha nova e o login passa a usar ela", async ({ page }) => {
  const email = unique();
  await criarConta(page, email);
  await sair(page);

  // pedido real pela tela
  await page.goto("/login");
  await page.getByRole("button", { name: /esqueci a senha/i }).click();
  await page.getByLabel("E-mail").last().fill(email);
  await page.getByRole("button", { name: /enviar link/i }).click();
  await expect(page.getByText(/confira seu e-mail/i)).toBeVisible();

  // abre o link que chegou no e-mail
  await page.goto(await linkDoEmail(email));

  await expect(page).toHaveURL(/\/nova-senha/, { timeout: 20_000 });
  await page.getByLabel("Senha nova").fill("outra-senha-456");
  await page.getByLabel("Repita a senha").fill("outra-senha-456");
  await page.getByRole("button", { name: /salvar senha nova/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

  await sair(page);
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("outra-senha-456");
  await page.getByRole("button", { name: /^entrar$/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
});
