import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

const menu = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Menu principal" });
const chave = (page: import("@playwright/test").Page, nome: string) => page.getByRole("switch", { name: new RegExp(`^${nome}:`) });

test.use({ viewport: { width: 1280, height: 800 } });

test("ligar e desligar um módulo muda o menu", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja dos Módulos");

  // MVP: cinco módulos ligados na criação; funil e compras ficam de fora
  await expect(menu(page).getByRole("link", { name: "Vendas" })).toBeVisible();
  await expect(menu(page).getByRole("link", { name: "Clientes" })).toBeVisible();
  await expect(menu(page).getByRole("link", { name: "Funil de clientes" })).toHaveCount(0);

  await page.goto("/configuracoes");
  await chave(page, "Funil de clientes").click();
  await expect(chave(page, "Funil de clientes")).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });
  await expect(menu(page).getByRole("link", { name: "Funil de clientes" })).toBeVisible();

  await chave(page, "Funil de clientes").click();
  await expect(menu(page).getByRole("link", { name: "Funil de clientes" })).toHaveCount(0, { timeout: 15_000 });
});

test("módulo com dependência não liga sem o outro e não desliga enquanto é usado", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja das Dependências");
  await page.goto("/configuracoes");

  await expect(chave(page, "Produtos")).toBeDisabled(); // Vendas depende dele
  await expect(page.getByText("Em uso por:").first()).toBeVisible();
  await expect(chave(page, "Compras e fornecedores")).toBeEnabled();

  await expect(chave(page, "Vendas")).toBeDisabled();
});

test("módulo desligado mostra a explicação ao abrir a rota direto", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja do Atalho");
  await page.goto("/funil");
  await expect(page.getByRole("heading", { name: /Funil de clientes está desligado/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: /Ligar em Configurações/ })).toBeVisible();
});
