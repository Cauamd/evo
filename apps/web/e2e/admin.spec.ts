import { expect, test } from "@playwright/test";
import { SENHA, codigoTotp, contaComEmpresa, criarAdminEvo, limparSessao, novaPagina, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

test("cliente comum não vê o /admin", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja Comum");
  await page.goto("/admin");
  await expect(page.getByText("Página não encontrada")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Registro de acesso" })).toHaveCount(0);
});

test("admin do Evo ativa o 2FA, acha a conta, liga um módulo e o acesso fica registrado", async ({ page, browser }) => {
  const dono = await novaPagina(browser);
  const donoEmail = unique("dono");
  const empresa = `Ateliê ${Date.now().toString(36)}`;
  await contaComEmpresa(dono, donoEmail, empresa);
  await dono.close();

  const email = unique("equipe");
  await criarAdminEvo(email);
  await page.goto("/login?voltar=%2Fadmin");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: /^entrar$/i }).click();

  // Primeiro acesso: cadastra o app autenticador
  await expect(page.getByText("Ative o segundo fator")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Gerar QR code" }).click();
  const segredo = (await page.locator("p.t-data").first().textContent())!.trim();
  await page.getByLabel("Código de 6 números").fill(codigoTotp(segredo));
  await page.getByRole("button", { name: "Ativar" }).click();

  // Contas
  await expect(page.getByRole("heading", { name: /Contas/ })).toBeVisible({ timeout: 20_000 });
  await page.getByPlaceholder(/Empresa, CPF/).fill(empresa);
  await expect(page.getByRole("row", { name: new RegExp(empresa) })).toContainText(donoEmail);
  await page.getByRole("button", { name: `Abrir ${empresa}` }).click();

  // Ficha e módulo
  await expect(page.getByRole("heading", { name: new RegExp(empresa) })).toBeVisible({ timeout: 20_000 });
  const funil = page.getByRole("switch", { name: /Funil de clientes/ });
  await expect(funil).toHaveAttribute("aria-checked", "false");
  await funil.click();
  await expect(funil).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });

  // Registro
  await page.getByRole("link", { name: "Registro de acesso" }).click();
  await expect(page.getByRole("row", { name: /Mudou módulo: funnel ligado/ }).first()).toContainText(email);
  await expect(page.getByRole("row", { name: new RegExp(`Abriu a ficha.*${empresa}`) }).first()).toBeVisible();

  // Nova sessão pede o código de novo (aal2 não fica salvo entre logins)
  await limparSessao(page);
  await page.goto("/login?voltar=%2Fadmin");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: /^entrar$/i }).click();
  await expect(page.getByText("Confirme que é você")).toBeVisible({ timeout: 20_000 });
});
