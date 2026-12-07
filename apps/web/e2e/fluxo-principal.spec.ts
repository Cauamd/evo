import { expect, test } from "@playwright/test";
import { APP_URL, contaComEmpresa, entrar, limparSessao, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// O roteiro de "pronta quando" da Fase 1: entrar, cadastrar, vender para um cliente,
// ver o estoque baixar e a compra na ficha; cancelar devolve o estoque e marca a compra.
test("fluxo principal: login, produto, venda para cliente, estoque, ficha e cancelamento", async ({ page }) => {
  const email = unique("fluxo");
  await contaComEmpresa(page, email, "Loja do Fluxo");
  await limparSessao(page);
  await entrar(page, email);
  await expect(page).toHaveURL(APP_URL, { timeout: 20_000 });

  // Produto com saldo
  await page.goto("/produtos?novo=1");
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Ecobag listrada");
  await form.getByLabel("Preço de venda").fill("25");
  await form.getByLabel("Quantidade em estoque hoje").fill("6");
  await form.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Ecobag listrada/ })).toBeVisible({ timeout: 15_000 });

  // Cliente
  await page.goto("/clientes?novo=1");
  const cli = page.getByRole("dialog");
  await cli.getByLabel("Nome").fill("Carla Dias");
  await cli.getByLabel(/Telefone/).fill("14997776655");
  await cli.getByRole("button", { name: /Cadastrar cliente/ }).click();
  await expect(page.getByRole("cell", { name: /^Carla Dias/ })).toBeVisible({ timeout: 15_000 });

  // Venda: 2 ecobags no Pix para a Carla
  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Ecobag listrada/ }).click();
  await venda.getByLabel("Qtd.").fill("2");
  await venda.locator("#sale-customer").click();
  await page.getByRole("option", { name: /Carla Dias/ }).click();
  await venda.getByRole("radio", { name: "Pix" }).click();
  await venda.getByRole("button", { name: /Confirmar R\$\s?50,00/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });

  // Estoque baixou
  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Ecobag listrada/ })).toContainText("4 un");

  // Compra na ficha
  await page.goto("/clientes");
  await page.getByRole("link", { name: /Carla Dias/ }).first().click();
  await expect(page.getByText(/Venda\s*#1/)).toBeVisible({ timeout: 15_000 });

  // Cancelar devolve o estoque e a ficha mostra a venda cancelada
  await page.goto("/vendas");
  await page.getByRole("button", { name: "Abrir venda 1" }).click();
  await page.getByRole("dialog", { name: "Venda #1" }).getByRole("button", { name: "Cancelar venda" }).click();
  await page.getByLabel("Motivo").fill("cliente trocou de ideia");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
  await expect(page.getByText("Venda #1 cancelada")).toBeVisible({ timeout: 15_000 });

  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Ecobag listrada/ })).toContainText("6 un");
  await page.goto("/clientes");
  await page.getByRole("link", { name: /Carla Dias/ }).first().click();
  await expect(page.getByText("Cancelada: cliente trocou de ideia")).toBeVisible({ timeout: 15_000 });
});
