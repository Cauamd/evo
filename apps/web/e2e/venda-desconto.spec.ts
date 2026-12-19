import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Teste da web: desconto maior que o item deixava o total negativo na tela. Agora avisa na hora e bloqueia a venda.
test("desconto maior que o item avisa, não mostra total negativo e bloqueia a venda", async ({ page }) => {
  await contaComEmpresa(page, unique("desc"), "Loja do Desconto");

  await page.goto("/produtos?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Chaveiro");
  await form.getByLabel("Preço de venda").fill("30");
  await form.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Chaveiro/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Chaveiro/ }).click();
  await venda.getByLabel("Desconto", { exact: true }).fill("100");

  await expect(venda.getByRole("alert").filter({ hasText: "O desconto do item é maior que o valor dele." })).toBeVisible();
  await expect(venda.getByText(/−\s?R\$/)).toHaveCount(0);
  await expect(venda.getByRole("button", { name: /^Confirmar/ })).toBeDisabled();

  // Corrigindo o desconto, a venda volta ao normal
  await venda.getByLabel("Desconto", { exact: true }).fill("5");
  await expect(venda.getByRole("alert").filter({ hasText: "O desconto do item" })).toHaveCount(0);
  await expect(venda.getByRole("button", { name: /Confirmar R\$\s?25,00/ })).toBeEnabled();
});
