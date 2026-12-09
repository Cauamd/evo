import { expect, test } from "@playwright/test";
import { contaComEmpresa, fecharTour, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 3, T4: o dashboard convida o dono a contar sobre o negócio; depois de responder, o convite some.
test("perfil do negócio: convite no dashboard e resposta", async ({ page }) => {
  await contaComEmpresa(page, unique("perfil"), "Loja do Perfil");
  await page.goto("/dashboard");
  await fecharTour(page);
  await expect(page.getByText("Conte sobre o seu negócio")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Responder" }).click();

  await expect(page).toHaveURL(/\/bem-vindo/);
  await page.getByRole("button", { name: "No balcão" }).click();
  await page.getByRole("button", { name: "Controlar estoque" }).click();
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(page.getByText("Perfil salvo")).toBeVisible({ timeout: 15_000 });

  await page.goto("/dashboard");
  await fecharTour(page);
  await expect(page.getByText("Conte sobre o seu negócio")).toHaveCount(0, { timeout: 15_000 });
});

test("perfil do negócio: pede ao menos um jeito de vender e uma dor", async ({ page }) => {
  await contaComEmpresa(page, unique("perfil"), "Loja do Perfil Vazio");
  await page.goto("/bem-vindo");
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(page.getByRole("alert")).toContainText("Marque pelo menos um jeito de vender.");
});
