import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// O assistente pergunta uma coisa por vez e só avança com resposta.
test("perfil do negócio: responde o assistente e vai para o painel", async ({ page }) => {
  await contaComEmpresa(page, unique("perfil"), "Loja do Perfil");
  await page.goto("/bem-vindo?refazer=1");
  const continuar = page.getByRole("button", { name: "Continuar", exact: true });
  await page.getByRole("radiogroup", { name: "Tipo de trabalho" }).getByRole("radio").first().click();
  await continuar.click();
  await page.getByRole("checkbox", { name: /No balcão/ }).click();
  await continuar.click();
  await page.getByRole("radiogroup", { name: "Tamanho do time" }).getByRole("radio").first().click();
  await continuar.click();
  await page.getByRole("checkbox", { name: /Controlar estoque/ }).click();
  await continuar.click();
  await expect(page.getByText("Plano sugerido")).toBeVisible();
  await page.getByRole("button", { name: "Ir para o meu painel" }).click();
  await expect(page.getByText(/Perfil salvo/)).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/dashboard/);
});

test("perfil do negócio: não avança sem resposta", async ({ page }) => {
  await contaComEmpresa(page, unique("perfil"), "Loja do Perfil Vazio");
  await page.goto("/bem-vindo?refazer=1");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.locator("main p[role=alert]")).toBeVisible();
  await expect(page.getByLabel("Passo 1 de 5")).toBeVisible();
});
