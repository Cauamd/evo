import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T3: variações (tamanho e cor), ficha técnica que baixa os insumos e custo calculado pela ficha.
test("variações, ficha técnica, baixa de insumos e custo", async ({ page }) => {
  await contaComEmpresa(page, unique("ficha"), "Loja da Ficha");

  // Insumo: tecido em quilos, custo R$ 50,00/kg, 10 kg
  await page.goto("/produtos?novo=1");
  const insumo = page.getByRole("dialog");
  await insumo.getByRole("tab", { name: "Insumo" }).click();
  await insumo.getByLabel("Nome").fill("Tecido");
  await insumo.getByLabel("Unidade").selectOption("kg");
  await insumo.getByLabel("Custo").fill("50");
  await insumo.getByLabel("Quantidade em estoque hoje").fill("10");
  await insumo.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByText("Cadastrado").first()).toBeVisible({ timeout: 15_000 });

  // Produto modelo
  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Camiseta");
  await prod.getByLabel("Preço de venda").fill("50");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Camiseta/ })).toBeVisible({ timeout: 15_000 });

  // Duas variações
  await page.getByRole("button", { name: "Variações de Camiseta" }).click();
  const vars = page.getByRole("dialog", { name: /Variações de Camiseta/ });
  await vars.getByLabel("Tamanho da variação 1").fill("M");
  await vars.getByLabel("Cor da variação 1").fill("Azul");
  await vars.getByLabel("Estoque da variação 1").fill("5");
  await vars.getByRole("button", { name: "Mais uma variação" }).click();
  await vars.getByLabel("Tamanho da variação 2").fill("G");
  await vars.getByLabel("Cor da variação 2").fill("Azul");
  await vars.getByLabel("Preço da variação 2").fill("55");
  await vars.getByRole("button", { name: "Criar 2 variações" }).click();
  await expect(page.getByText("2 variações criadas")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("cell", { name: /^Camiseta · M · Azul/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: /^Camiseta · G · Azul/ })).toBeVisible();

  // Combinação repetida é recusada
  await page.getByRole("button", { name: "Variações de Camiseta" }).click();
  const repete = page.getByRole("dialog", { name: /Variações de Camiseta/ });
  await repete.getByLabel("Tamanho da variação 1").fill("m");
  await repete.getByLabel("Cor da variação 1").fill("azul");
  await repete.getByRole("button", { name: "Criar variação" }).click();
  await expect(repete.getByText(/já existe/)).toBeVisible();
  await repete.getByRole("button", { name: "Fechar", exact: true }).first().click();

  // Ficha da variação M: 0,8 kg de tecido = R$ 40,00
  await page.getByRole("button", { name: "Ficha técnica de Camiseta · M · Azul" }).click();
  const ficha = page.getByRole("dialog", { name: /Ficha técnica de Camiseta · M · Azul/ });
  await ficha.getByRole("button", { name: "Adicionar insumo" }).click();
  await ficha.getByLabel("Insumo 1", { exact: true }).selectOption({ label: "Tecido" });
  await ficha.getByLabel("Quantidade do insumo 1").fill("0,8");
  await expect(ficha.getByText(/R\$\s?40,00/)).toBeVisible();
  await ficha.getByRole("button", { name: "Salvar ficha" }).click();
  await expect(page.getByText("Ficha técnica salva")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("row", { name: /Camiseta · M · Azul/ })).toContainText("40,00", { timeout: 15_000 });

  // Venda: o modelo não aparece, a variação sim
  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await expect(page.getByRole("option", { name: /Camiseta · G · Azul/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /^Camiseta\b(?! ·)/ })).toHaveCount(0);
  await page.getByRole("option", { name: /Camiseta · M · Azul/ }).click();
  await venda.getByLabel("Qtd.").fill("2");
  await venda.getByRole("radio", { name: "Pix" }).click();
  await venda.getByRole("button", { name: /Confirmar R\$\s?100,00/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });

  // Estoque: a variação baixou 2 e o tecido 1,6 kg
  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Camiseta · M · Azul/ })).toContainText("3 un", { timeout: 15_000 });
  await expect(page.getByRole("row", { name: /Tecido/ })).toContainText("8,4", { timeout: 15_000 });
});
