import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T6: o sino avisa estoque baixo e o dono vê no registro quem cancelou uma venda.
test("avisos de estoque baixo e registro de alterações", async ({ page }) => {
  await contaComEmpresa(page, unique("aud"), "Loja da Auditoria");

  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca lilás");
  await prod.getByLabel("Preço de venda").fill("30");
  await prod.getByLabel("Quantidade em estoque hoje").fill("3");
  await prod.getByLabel("Avisar quando chegar a").fill("5");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByText("Cadastrado").first()).toBeVisible({ timeout: 15_000 });

  // Sino: estoque abaixo do mínimo
  await page.goto("/estoque");
  await page.getByRole("button", { name: /^Avisos/ }).click();
  await expect(page.getByText("Falta pouco: Caneca lilás (3 em estoque)")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("Escape");

  // Venda e cancelamento
  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Caneca lilás/ }).click();
  await venda.getByRole("radio", { name: "Pix" }).click();
  await venda.getByRole("button", { name: /^Confirmar/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });
  await page.goto("/vendas");
  await page.getByRole("button", { name: "Abrir venda 1" }).click();
  await page.getByRole("dialog", { name: "Venda #1" }).getByRole("button", { name: "Cancelar venda" }).click();
  await page.getByLabel("Motivo").fill("cliente desistiu");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
  await expect(page.getByText("Venda #1 cancelada")).toBeVisible({ timeout: 15_000 });

  // Registro do dono
  await page.goto("/auditoria");
  await expect(page.getByText(/Cancelou a venda #1/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/cliente desistiu/)).toBeVisible();
});
