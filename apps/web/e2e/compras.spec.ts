import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T1: fornecedor, compra recebida sobe o estoque e muda o custo (custo médio),
// "o que repor" mostra o que está abaixo do mínimo, cancelar estorna.
test("compras: fornecedor, o que repor, compra recebida com custo médio e cancelamento", async ({ page }) => {
  await contaComEmpresa(page, unique("compras"), "Loja das Compras");

  await page.goto("/configuracoes");
  await page.getByRole("switch", { name: /^Compras e fornecedores:/ }).click();
  await expect(page.getByRole("switch", { name: /^Compras e fornecedores:/ })).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });

  // Produto: custo 10, tem 2, mínimo 5
  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca azul");
  await prod.getByLabel("Custo").fill("10");
  await prod.getByLabel("Preço de venda").fill("35");
  await prod.getByLabel("Quantidade em estoque hoje").fill("2");
  await prod.getByLabel("Avisar quando chegar a").fill("5");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Caneca azul/ })).toBeVisible({ timeout: 15_000 });

  // O que repor: 2 × 5 − 2 = 8
  await page.goto("/estoque?aba=repor");
  await expect(page.getByRole("row", { name: /Caneca azul/ })).toContainText("8 un", { timeout: 15_000 });

  // Fornecedor
  await page.goto("/fornecedores?novo=1");
  const forn = page.getByRole("dialog");
  await forn.getByLabel("Nome").fill("Atacado Central");
  await forn.getByLabel(/Telefone/).fill("14991121573");
  await forn.getByRole("button", { name: "Cadastrar fornecedor" }).click();
  await expect(page.getByRole("heading", { name: "Atacado Central" })).toBeVisible({ timeout: 15_000 });

  // Compra de 8 canecas a R$ 16 já recebida, atualizando o custo: (2×10 + 8×16) / 10 = 14,80
  await page.goto("/compras?nova=1");
  const compra = page.getByRole("dialog", { name: "Registrar compra" });
  await compra.locator("#pf-supplier").click();
  await page.getByRole("listbox").getByRole("option", { name: /Atacado Central/ }).click();
  await compra.getByLabel("Produto do estoque para o item 1").selectOption({ label: "Caneca azul · tem 2 un." });
  await compra.getByLabel("Quantidade do item 1").fill("8");
  await compra.getByLabel("Valor unitário do item 1").fill("16");
  await compra.getByText("Já recebi a mercadoria").click();
  await expect(compra.getByText("R$ 10,00 → R$ 14,80")).toBeVisible();
  await compra.getByRole("button", { name: "Registrar compra" }).click();
  await expect(page.getByText("Compra registrada")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("#1")).toBeVisible();

  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Caneca azul/ })).toContainText("10 un", { timeout: 15_000 });
  await page.goto("/produtos");
  await expect(page.getByRole("row", { name: /Caneca azul/ })).toContainText("14,80");

  // Cancelar estorna o estoque
  await page.goto("/compras");
  await page.getByRole("button", { name: "Cancelar compra 1" }).click();
  await page.getByLabel("Motivo").fill("veio a cor errada");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar compra" }).click();
  await expect(page.getByText("Compra cancelada")).toBeVisible({ timeout: 15_000 });
  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Caneca azul/ })).toContainText("2 un", { timeout: 15_000 });
});
