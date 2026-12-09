import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique, vencerTeste } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T7: teste grátis com faixa de aviso; vencido, a conta cai no Essencial (com limites) e a exportação continua.
test("teste vencido: cai no Essencial, cadastra no limite e exporta", async ({ page }) => {
  const nome = `Loja do Teste ${Date.now().toString(36)}`;
  await contaComEmpresa(page, unique("ass"), nome);
  await expect(page.getByText("Teste grátis: faltam 14 dias")).toBeVisible({ timeout: 15_000 });

  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca teste");
  await prod.getByLabel("Preço de venda").fill("30");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByText("Cadastrado").first()).toBeVisible({ timeout: 15_000 });

  await vencerTeste(nome);
  await page.goto("/produtos?novo=1");
  await expect(page.getByText("Seu teste grátis acabou")).toBeVisible({ timeout: 15_000 });

  // Vencido, a conta cai no Essencial: ainda cadastra dentro do limite e os dados continuam na tela
  const novo = page.getByRole("dialog");
  await novo.getByLabel("Nome").fill("Caneca do Essencial");
  await novo.getByLabel("Preço de venda").fill("30");
  await novo.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByText("Cadastrado").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("cell", { name: /^Caneca teste/ })).toBeVisible();

  // Exporta os dados
  await page.goto("/assinatura");
  await expect(page.getByText("Teste vencido")).toBeVisible({ timeout: 15_000 });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Produtos e estoque" }).click();
  expect((await download).suggestedFilename()).toBe("evo-products.csv");
});
