import { expect, test } from "@playwright/test";
import { contaComEmpresa, ligarModulo, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 3, T6 a T9: orçamento com link público; o cliente aprova sem login e a pessoa vê a mudança.
test("orçamento: cria, envia o link e o cliente aprova", async ({ page, browser }) => {
  await contaComEmpresa(page, unique("orc"), "Loja dos Orçamentos");
  await ligarModulo(page, "Orçamentos");

  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca de orçamento");
  await prod.getByLabel("Preço de venda").fill("30");
  await prod.getByLabel("Quantidade em estoque hoje").fill("10");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Caneca de orçamento/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/orcamentos");
  await page.getByRole("button", { name: "Novo orçamento" }).first().click();
  const form = page.getByRole("dialog");
  await form.locator('[id^="orc-i-"]').first().click();
  await page.getByRole("option", { name: /Caneca de orçamento/ }).click();
  await form.getByLabel("Qtd.").fill("2");
  await form.getByRole("button", { name: "Salvar e enviar" }).click();
  await expect(page.getByText(/Orçamento #1 pronto para enviar/)).toBeVisible({ timeout: 15_000 });

  // O link do WhatsApp carrega o endereço público do orçamento
  const zap = await page.getByRole("link", { name: "WhatsApp" }).getAttribute("href");
  const codigo = decodeURIComponent(zap ?? "").match(/\/o\/([0-9a-f]{64})/)?.[1];
  expect(codigo).toBeTruthy();

  const cliente = await (await browser.newContext({ locale: "pt-BR" })).newPage();
  await cliente.goto(`/o/${codigo}`);
  await expect(cliente.getByText("Caneca de orçamento")).toBeVisible({ timeout: 15_000 });
  await cliente.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(cliente.getByText("Orçamento aprovado!")).toBeVisible({ timeout: 15_000 });

  await page.reload();
  await expect(page.getByText("Aprovado").first()).toBeVisible({ timeout: 15_000 });
});

test("orçamento: código inválido dá 404", async ({ page }) => {
  const r = await page.goto(`/o/${"0".repeat(64)}`);
  expect(r?.status()).toBe(404);
});
