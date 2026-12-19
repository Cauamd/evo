import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Estoque (tela nova): entrada direto, perda com confirmação, histórico com saldo corrido e transferência entre unidades.
test("estoque: movimenta, confirma a perda e transfere entre unidades", async ({ page }) => {
  await contaComEmpresa(page, unique("mov"), "Loja do Estoque");

  await page.goto("/produtos?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Caneca azul");
  await form.getByLabel("Preço de venda").fill("30");
  await form.getByLabel("Quantidade em estoque hoje").fill("6");
  await form.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Caneca azul/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/estoque");
  const linha = page.getByRole("row", { name: /Caneca azul/ });
  await linha.getByRole("button", { name: "Dar entrada em Caneca azul" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel("Quantidade").fill("4");
  await expect(janela.getByText("Saldo depois: 10 un.")).toBeVisible();
  await janela.getByRole("button", { name: "Salvar movimentação" }).click();
  await expect(linha).toContainText("10 un.", { timeout: 15_000 });
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Movimentar" }).click();
  await janela.getByRole("radio", { name: /Perda/ }).click();
  await janela.getByLabel("Quantidade").fill("3");
  await janela.getByRole("button", { name: "Salvar movimentação" }).click();
  await expect(janela.getByText(/vai de 10 un\. para 7 un\./)).toBeVisible();
  await janela.getByRole("button", { name: "Confirmar" }).click();
  await expect(linha).toContainText("7 un.", { timeout: 15_000 });
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await linha.getByRole("button", { name: "Histórico de Caneca azul" }).click();
  await expect(janela.getByText("saldo 7 un.")).toBeVisible({ timeout: 15_000 });
  await expect(janela.getByText("saldo 10 un.")).toBeVisible();
  await expect(janela.getByText("saldo 6 un.")).toBeVisible();

  await page.goto("/unidades");
  await page.getByRole("button", { name: "Nova unidade" }).click();
  await janela.getByLabel("Nome").fill("Loja do Centro");
  await janela.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Unidade criada")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Transferir Caneca azul" }).click();
  await expect(janela.getByText("Tem 7 un.")).toBeVisible({ timeout: 15_000 });
  await janela.getByLabel("Quantidade").fill("2");
  await janela.getByRole("button", { name: "Transferir" }).click();
  await expect(page.getByText("Unidade principal → Loja do Centro")).toBeVisible({ timeout: 15_000 });
});
