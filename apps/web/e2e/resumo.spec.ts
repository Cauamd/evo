import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T4: Resumo de vendas e Dashboard leem as mesmas funções do banco e mostram o mesmo total.
test("resumo de vendas e dashboard mostram o total vendido", async ({ page }) => {
  await contaComEmpresa(page, unique("resumo"), "Loja do Resumo");

  await page.goto("/configuracoes");
  for (const nome of ["Relatórios", "Dashboard"]) {
    const sw = page.getByRole("switch", { name: new RegExp(`^${nome}:`) });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });
  }

  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca rosa");
  await prod.getByLabel("Preço de venda").fill("40");
  await prod.getByLabel("Quantidade em estoque hoje").fill("10");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByText("Cadastrado").first()).toBeVisible({ timeout: 15_000 });

  // Duas vendas: 2 × R$ 40,00 no Pix e 1 × R$ 40,00 no dinheiro = R$ 120,00
  for (const [qtd, forma] of [["2", "Pix"], ["1", "Dinheiro"]] as const) {
    await page.goto("/vendas?nova=1");
    const venda = page.getByRole("dialog", { name: "Registrar venda" });
    await venda.locator("#sale-product").click();
    await page.getByRole("option", { name: /Caneca rosa/ }).click();
    await venda.getByLabel("Qtd.").fill(qtd);
    await venda.getByRole("radio", { name: forma }).click();
    await venda.getByRole("button", { name: /^Confirmar/ }).click();
    await expect(page.getByText(/Venda #\d+ registrada/)).toBeVisible({ timeout: 15_000 });
  }

  // Resumo
  await page.goto("/relatorio-vendas");
  await expect(page.getByText("Total vendido", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/R\$\s?120,00/).first()).toBeVisible();
  await expect(page.getByText("2 linhas", { exact: false })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Caneca rosa" }).first()).toBeVisible();

  // Dashboard com o mesmo total
  await page.goto("/dashboard");
  await expect(page.getByText("Arrecadado no mês").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/R\$\s?120,00/).first()).toBeVisible();

  // "Primeiros passos" vem do que existe no banco: já tem produto e venda, então esses dois estão concluídos.
  await expect(page.getByRole("link", { name: /Cadastrar um produto.*concluído/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: /Registrar a primeira venda.*concluído/ })).toBeVisible();

  // Navegador que pausa a animação (aba em segundo plano): o número ainda chega ao valor final, e não fica no meio.
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.goto("/dashboard");
  await expect(page.getByText("Arrecadado no mês").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/R\$\s?120,00/).first()).toBeVisible({ timeout: 10_000 });

  // Resumo de compras abre (compras desligado: sem permissão, mostra erro claro em vez de números errados)
  await page.goto("/relatorio-compras");
  await expect(page.locator("body")).toContainText(/Resumo de compras|Compras|módulo/i, { timeout: 15_000 });
});
