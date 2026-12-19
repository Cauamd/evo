import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Teste da web: o diálogo de venda mostrou "Em estoque: 10" para produtos com saldo 15. Aqui o saldo da venda precisa
// ser o mesmo do Estoque, também depois de uma entrada de mercadoria.
test("venda mostra o saldo real do estoque, acima de 10 e depois de uma entrada", async ({ page }) => {
  await contaComEmpresa(page, unique("saldo"), "Loja do Saldo");

  await page.goto("/produtos?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Camiseta saldo");
  await form.getByLabel("Preço de venda").fill("50");
  await form.getByLabel("Quantidade em estoque hoje").fill("15");
  await form.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Camiseta saldo/ })).toBeVisible({ timeout: 15_000 });

  // Entrada de 5: o saldo vai a 20
  await page.goto("/estoque");
  await page.getByRole("row", { name: /Camiseta saldo/ }).getByRole("button", { name: /Entrada/ }).click();
  const entrada = page.getByRole("dialog", { name: "Entrada de estoque" });
  // O campo começa vazio (não "0") e número gigante vira aviso no campo (teste da web, EST-09/10)
  await expect(entrada.getByLabel("Quantidade que chegou")).toHaveValue("");
  await entrada.getByLabel("Quantidade que chegou").fill("99999999999999");
  await entrada.getByRole("button", { name: "Registrar entrada" }).click();
  await expect(entrada.getByText("No máximo 9.999.999")).toBeVisible();
  await entrada.getByLabel("Quantidade que chegou").fill("5");
  await entrada.getByRole("button", { name: "Registrar entrada" }).click();
  await expect(page.getByText("Entrada registrada")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("row", { name: /Camiseta saldo/ })).toContainText("20 un");

  // Na venda: o saldo da lista e o da linha do item são os mesmos do Estoque
  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await expect(page.getByRole("option", { name: /Camiseta saldo/ })).toContainText("20 un");
  await page.getByRole("option", { name: /Camiseta saldo/ }).click();
  await expect(venda.getByText("Em estoque: 20 un")).toBeVisible();
});
