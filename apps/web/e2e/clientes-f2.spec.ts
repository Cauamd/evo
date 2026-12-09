import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T5: tags, aviso de cadastro repetido e anotações de atendimento.
test("clientes: tags, duplicidade e anotações", async ({ page }) => {
  await contaComEmpresa(page, unique("cli"), "Loja dos Clientes");

  await page.goto("/clientes?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Maria Souza");
  await form.getByLabel(/Telefone/).fill("14991121573");
  await form.getByLabel("Tags").fill("Atacado");
  await form.getByLabel("Tags").press("Enter");
  await form.getByRole("button", { name: "+ vip" }).click();
  await expect(form.getByRole("list", { name: "Tags do cliente" })).toContainText("atacado");
  await form.getByRole("button", { name: /^Cadastrar cliente/ }).click();
  await expect(page.getByText("Cliente cadastrado")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("sem e-mail · atacado · vip")).toBeVisible();

  // Mesmo telefone em outro cadastro: aviso, mas deixa salvar
  await page.goto("/clientes?novo=1");
  const outro = page.getByRole("dialog");
  await outro.getByLabel("Nome").fill("Maria S.");
  await outro.getByLabel(/Telefone/).fill("14991121573");
  await expect(outro.getByText("Maria Souza já usa esse telefone.")).toBeVisible({ timeout: 15_000 });
  await outro.getByRole("button", { name: "Cancelar" }).click();

  // Anotação no histórico
  await page.goto("/clientes");
  await page.getByRole("link", { name: /Maria Souza/ }).first().click();
  await expect(page.getByText("Anotações de atendimento")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Nova anotação").fill("Prefere falar à tarde");
  await page.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(page.getByText("Anotação salva")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Prefere falar à tarde")).toBeVisible();
  await page.getByRole("button", { name: "Apagar anotação" }).click();
  await expect(page.getByText("Nenhuma anotação ainda.")).toBeVisible({ timeout: 15_000 });
});
