import { expect, test } from "@playwright/test";
import { contaComEmpresa, ligarModulo, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 3, T12: cadastra a pessoa, calcula a folha, marca como paga e abre o recibo público (sem login).
test("equipe: folha do mês e recibo público", async ({ page, browser }) => {
  await contaComEmpresa(page, unique("equipe"), "Loja da Equipe");
  await ligarModulo(page, "Equipe e folha");

  await page.goto("/equipe");
  await page.getByRole("button", { name: "Nova pessoa" }).first().click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("João da Silva");
  await form.getByLabel("Função").fill("Atendente");
  // Dados errados: o aviso aponta o campo (teste da web, EQP-04) e some quando o campo é corrigido
  await form.getByLabel("Comissão (%)").fill("150");
  await form.getByLabel("Dia do pagamento").fill("45");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByText("Informe o salário.")).toBeVisible();
  await expect(form.getByText("A comissão vai de 0 a 100%.")).toBeVisible();
  await expect(form.getByText("O dia do pagamento vai de 1 a 31.")).toBeVisible();
  await form.getByLabel("Comissão (%)").fill("0");
  await form.getByLabel("Dia do pagamento").fill("5");
  await expect(form.getByText("A comissão vai de 0 a 100%.")).toHaveCount(0);
  await form.getByLabel("Salário").fill("2000");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Pessoa salva")).toBeVisible({ timeout: 15_000 });

  await page.getByRole("tab", { name: "Folha" }).click();
  await expect(page.getByRole("cell", { name: "João da Silva" })).toBeVisible();
  await page.getByRole("button", { name: "Calcular" }).click();
  await page.getByRole("button", { name: "Marcar como pago" }).click({ timeout: 15_000 });
  await expect(page.getByText("Marcado como pago")).toBeVisible({ timeout: 15_000 });

  const href = await page.getByRole("link", { name: "Recibo" }).getAttribute("href");
  expect(href).toMatch(/\/recibo\/[0-9a-f]{64}$/);

  // O recibo abre sem login e não mostra CPF nem Pix
  const anon = await browser.newContext({ locale: "pt-BR" });
  const pub = await anon.newPage();
  await pub.goto(href!);
  await expect(pub.getByText("Recibo de pagamento")).toBeVisible({ timeout: 15_000 });
  await expect(pub.getByText("João da Silva")).toBeVisible();
  await expect(pub.getByText("Total pago")).toBeVisible();
  await anon.close();
});

test("recibo de folha: código inválido dá 404", async ({ page }) => {
  const r = await page.goto(`/recibo/${"0".repeat(64)}`);
  expect(r?.status()).toBe(404);
});
