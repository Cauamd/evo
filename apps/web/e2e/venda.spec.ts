import { expect, test, type Page } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

async function cadastrarProduto(page: Page, nome: string, preco: string, estoque: string) {
  await page.goto("/produtos?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill(nome);
  await form.getByLabel("Preço de venda").fill(preco);
  await form.getByLabel("Quantidade em estoque hoje").fill(estoque);
  await form.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: new RegExp(`^${nome}`) })).toBeVisible({ timeout: 15_000 });
}

test("produto, venda com troco, baixa de estoque e cancelamento", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja da Venda");
  await cadastrarProduto(page, "Caneca branca", "30", "5");

  // Venda: 2 canecas, dinheiro, recebe 100 e o troco aparece
  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Caneca branca/ }).click();
  await venda.getByLabel("Qtd.").fill("2");
  await venda.getByRole("radio", { name: "Dinheiro" }).click();
  await venda.getByLabel("Recebi em dinheiro").fill("100");
  await expect(venda.getByText(/Troco: R\$\s?40,00/)).toBeVisible();
  await venda.getByRole("button", { name: /Confirmar R\$\s?60,00/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });

  // Estoque baixou de 5 para 3
  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Caneca branca/ })).toContainText("3 un");

  // Cancelar com motivo devolve o estoque
  await page.goto("/vendas");
  await page.getByRole("button", { name: "Abrir venda 1" }).click();
  const detalhe = page.getByRole("dialog", { name: "Venda #1" });
  await detalhe.getByRole("button", { name: "Cancelar venda" }).click();
  await page.getByLabel("Motivo").fill("cliente desistiu");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
  await expect(page.getByText("Venda #1 cancelada")).toBeVisible({ timeout: 15_000 });

  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Caneca branca/ })).toContainText("5 un");
});

test("cliente novo na hora da venda e ficha com histórico", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja do Cliente");
  await cadastrarProduto(page, "Boné preto", "45", "10");

  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Boné preto/ }).click();
  await venda.locator("#sale-customer").click();
  await page.getByRole("button", { name: /Cadastrar cliente novo/ }).click();
  const cliente = page.getByRole("dialog", { name: "Cliente novo" });
  await cliente.getByLabel("Nome").fill("Ana Lima");
  await cliente.getByLabel(/Telefone/).fill("14991121573");
  await cliente.getByRole("button", { name: "Cadastrar cliente" }).click();
  await expect(venda.locator("#sale-customer")).toContainText("Ana Lima", { timeout: 15_000 });
  await venda.getByRole("button", { name: /Confirmar/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });

  await page.goto("/clientes");
  await page.getByRole("link", { name: /Ana Lima/ }).first().click();
  await expect(page.getByRole("heading", { name: /Histórico de compras/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Venda\s*#1/)).toBeVisible();
  await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me\/5514991121573/);
});
