import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Teste da web (NAV-01): o Ctrl K só achava páginas e ações; agora acha clientes, produtos e venda pelo número.
test("Ctrl K acha cliente (sem acento), produto e páginas", async ({ page }) => {
  await contaComEmpresa(page, unique("busca"), "Loja da Busca");

  await page.goto("/clientes?novo=1");
  const cli = page.getByRole("dialog");
  await cli.getByLabel("Nome").fill("João Silva Busca");
  await cli.getByRole("button", { name: /^Cadastrar cliente/ }).click();
  await expect(page.getByText("Cliente cadastrado")).toBeVisible({ timeout: 15_000 });

  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca Busca");
  await prod.getByLabel("Preço de venda").fill("25");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Caneca Busca/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/dashboard");
  await page.keyboard.press("Control+k");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" }).or(page.locator("[cmdk-root]"));
  await page.getByPlaceholder(/Buscar página, ação, cliente ou produto/).fill("joao");
  await expect(paleta.getByText("João Silva Busca")).toBeVisible({ timeout: 10_000 });

  await page.getByPlaceholder(/Buscar página, ação, cliente ou produto/).fill("caneca");
  await expect(paleta.getByText("Caneca Busca")).toBeVisible();

  // Páginas e ações continuam
  await page.getByPlaceholder(/Buscar página, ação, cliente ou produto/).fill("novo cli");
  await expect(paleta.getByText("Novo cliente")).toBeVisible();

  // Abre a ficha do cliente
  await page.getByPlaceholder(/Buscar página, ação, cliente ou produto/).fill("joao");
  await paleta.getByText("João Silva Busca").click();
  await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]{36}/, { timeout: 15_000 });
});
