import { expect, test } from "@playwright/test";
import { contaComEmpresa, ligarModulo, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 3, T10: contas a pagar (plano Completo; o teste grátis vale como Deluxe).
test("contas a pagar: lança, marca como paga e exclui", async ({ page }) => {
  await contaComEmpresa(page, unique("pagar"), "Loja das Contas");
  await ligarModulo(page, "Compras e fornecedores");
  await page.goto("/pagar");
  await expect(page.getByText("Nenhuma conta lançada")).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const form = page.getByRole("dialog");
  await form.getByLabel("O que é").fill("Aluguel");
  await form.getByLabel("Fornecedor").fill("Imobiliária");
  await form.getByLabel("Valor").fill("1500");
  await form.getByRole("button", { name: "Lançar" }).click();
  await expect(page.getByText("Conta lançada")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("cell", { name: /^Aluguel · Imobiliária/ })).toBeVisible();
  await expect(page.getByText("Vence em breve")).toBeVisible();

  await page.getByRole("button", { name: "Marcar paga" }).click();
  await expect(page.getByText("Paga", { exact: true })).toBeVisible({ timeout: 15_000 });

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Excluir Aluguel" }).click();
  await expect(page.getByText("Nenhuma conta lançada")).toBeVisible({ timeout: 15_000 });
});

test("contas a pagar: valor zero não passa", async ({ page }) => {
  await contaComEmpresa(page, unique("pagar"), "Loja das Contas Zero");
  await ligarModulo(page, "Compras e fornecedores");
  await page.goto("/pagar");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const form = page.getByRole("dialog");
  await form.getByLabel("O que é").fill("Luz");
  await form.getByRole("button", { name: "Lançar" }).click();
  await expect(form.getByRole("alert")).toContainText("Informe o valor.");
});
