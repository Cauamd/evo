import { expect, test } from "@playwright/test";
import { contaComEmpresa, ligarModulo, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 3, T10: abre com troco, sangria, fechamento com contagem.
test("caixa: abre, faz sangria e fecha conferindo a gaveta", async ({ page }) => {
  await contaComEmpresa(page, unique("caixa"), "Loja do Caixa");
  await ligarModulo(page, "Caixa");

  await page.goto("/caixa");
  await expect(page.getByText("Caixa fechado", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Valor inicial (troco)").fill("50");
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await expect(page.getByText("Caixa aberto").first()).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "Sangria" }).click();
  const sangria = page.getByRole("dialog");
  // Mais do que tem na gaveta (R$ 50,00): avisa e não registra
  await expect(sangria.getByText(/Na gaveta agora: R\$\s?50,00/)).toBeVisible();
  await sangria.getByLabel("Valor").fill("500");
  await sangria.getByLabel("Motivo").fill("levei para o banco");
  await sangria.getByRole("button", { name: "Registrar" }).click();
  await expect(sangria.getByText(/Só tem R\$\s?50,00 na gaveta/)).toBeVisible();
  await expect(page.getByText("Sangria registrada")).toHaveCount(0);
  await sangria.getByLabel("Valor").fill("10");
  await sangria.getByLabel("Motivo").fill("levei para o banco");
  await sangria.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText(/^Sangria de .* registrada$/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/R\$\s?40,00/).first()).toBeVisible();

  await page.getByRole("button", { name: "Fechar caixa" }).first().click();
  const fechar = page.getByRole("dialog");
  await fechar.getByLabel("Quanto tem na gaveta agora?").fill("40");
  await fechar.getByRole("button", { name: "Fechar caixa" }).click();
  await expect(page.getByText("Caixa fechado", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Caixas anteriores")).toBeVisible();
});
