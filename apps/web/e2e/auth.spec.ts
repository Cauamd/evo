import { expect, test } from "@playwright/test";
import { SENHA, cadastrar, contaComEmpresa, entrar, limparSessao, linkDoEmail, unique } from "./helpers";

test("cadastro cria a conta, leva a criar a empresa e mantém a sessão ao recarregar", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja da Maria");
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard/);
});

test("login com senha certa entra e com senha errada mostra o erro em português", async ({ page }) => {
  const email = unique();
  await contaComEmpresa(page, email, "Loja da Maria");
  await limparSessao(page);

  await entrar(page, email, "senha-errada-999");
  await expect(page.getByText(/E-mail ou senha incorretos/)).toBeVisible();

  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: /^entrar$/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
});

test("sem sessão, uma tela do sistema manda para o login", async ({ page }) => {
  await page.goto("/vendas");
  await expect(page).toHaveURL(/\/login\?voltar=%2Fvendas/);
});

test("conta sem empresa é levada a criar uma antes de ver o painel", async ({ page }) => {
  await cadastrar(page, unique());
  await expect(page).toHaveURL(/\/empresa/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/empresa/, { timeout: 20_000 });
});

test("recuperação de senha: link do e-mail leva à senha nova e o login passa a usar ela", async ({ page }) => {
  const email = unique();
  await contaComEmpresa(page, email, "Loja da Maria");
  await limparSessao(page);

  await page.goto("/login");
  await page.getByRole("button", { name: /esqueci a senha/i }).click();
  await page.getByLabel("E-mail").last().fill(email);
  await page.getByRole("button", { name: /enviar link/i }).click();
  await expect(page.getByText(/confira seu e-mail/i)).toBeVisible();

  await page.goto(await linkDoEmail(email, /reset|recover|senha|password/i));
  await expect(page).toHaveURL(/\/nova-senha/, { timeout: 20_000 });
  await page.getByLabel("Senha nova").fill("outra-senha-456");
  await page.getByLabel("Repita a senha").fill("outra-senha-456");
  await page.getByRole("button", { name: /salvar senha nova/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

  await limparSessao(page);
  await entrar(page, email, "outra-senha-456");
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
});
