import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Teste do app (B1 e B8): unidade inteira não aceita fração e a contagem confirma a diferença antes de aplicar.
test("contagem: recusa fração em un. e confirma a diferença antes de ajustar", async ({ page }) => {
  await contaComEmpresa(page, unique("contagem"), "Loja da Contagem");

  await page.goto("/produtos?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Camiseta lisa");
  await form.getByLabel("Preço de venda").fill("30");
  await form.getByLabel("Quantidade em estoque hoje").fill("6");
  await form.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Camiseta lisa/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/estoque/contagem");
  const contado = page.getByLabel("Contado: Camiseta lisa");
  await expect(contado).toBeVisible({ timeout: 15_000 });

  // B1: 1,5 em produto por unidade é recusado antes de chegar ao banco.
  await contado.fill("1,5");
  await page.getByRole("button", { name: "Aplicar contagem" }).click();
  await expect(page.getByText(/unidades inteiras/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // B8: a confirmação mostra a diferença; só aplica depois de confirmar.
  await contado.fill("5");
  await page.getByRole("button", { name: "Aplicar contagem" }).click();
  const confirmar = page.getByRole("dialog");
  await expect(confirmar.getByText("Camiseta lisa: 6 un. → 5 un. (−1 un.)")).toBeVisible();
  await confirmar.getByRole("button", { name: "Voltar" }).click();
  // Espera a janela fechar: durante a animação o botão dela ainda existe e o nome se repete.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "6 un." })).toBeVisible();

  await page.getByRole("button", { name: "Aplicar contagem" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Aplicar contagem" }).click();
  await expect(page.getByText("1 item ajustado")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("cell", { name: "5 un." })).toBeVisible({ timeout: 15_000 });
});
