import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 2, T2: venda fiado, recebimento parcial e total, e comprovante em link público (sem login).
test("fiado: recebe em duas vezes e o comprovante abre sem login", async ({ page, browser }) => {
  await contaComEmpresa(page, unique("fiado"), "Loja do Fiado");

  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Caneca verde");
  await prod.getByLabel("Preço de venda").fill("30");
  await prod.getByLabel("Quantidade em estoque hoje").fill("5");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Caneca verde/ })).toBeVisible({ timeout: 15_000 });

  // Venda fiado de R$ 30,00 para um cliente novo
  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Caneca verde/ }).click();
  await venda.locator("#sale-customer").click();
  await page.getByRole("button", { name: /Cadastrar cliente novo/ }).click();
  const cliente = page.getByRole("dialog", { name: "Cliente novo" });
  await cliente.getByLabel("Nome").fill("Ana Lima");
  await cliente.getByLabel(/Telefone/).fill("14991121573");
  await cliente.getByRole("button", { name: "Cadastrar cliente" }).click();
  await expect(venda.locator("#sale-customer")).toContainText("Ana Lima", { timeout: 15_000 });
  await venda.getByRole("radio", { name: "Fiado" }).click();
  await venda.getByRole("button", { name: /Confirmar R\$\s?30,00/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });

  // A receber: aparece com tudo em aberto
  await page.goto("/receber");
  const linha = page.getByRole("row", { name: /Ana Lima/ });
  await expect(linha).toContainText("R$ 30,00", { timeout: 15_000 });
  await expect(page.getByText("Total a receber")).toBeVisible();

  // Recebimento parcial de R$ 10,00 em Pix
  await linha.getByRole("button", { name: "Receber" }).click();
  const receber = page.getByRole("dialog", { name: "Receber fiado" });
  await receber.getByLabel("Quanto o cliente pagou").fill("10");
  await receber.getByRole("button", { name: "Registrar recebimento" }).click();
  await expect(page.getByText("Recebimento registrado")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("row", { name: /Ana Lima/ })).toContainText("R$ 20,00");

  // Valor maior do que falta é recusado
  await page.getByRole("row", { name: /Ana Lima/ }).getByRole("button", { name: "Receber" }).click();
  await receber.getByLabel("Quanto o cliente pagou").fill("25");
  await receber.getByRole("button", { name: "Registrar recebimento" }).click();
  await expect(receber.getByText("O valor passa do que falta receber")).toBeVisible();

  // Receber o resto quita e o fiado some da lista
  await receber.getByLabel("Quanto o cliente pagou").fill("20");
  await receber.getByRole("button", { name: "Registrar recebimento" }).click();
  await expect(page.getByText("Fiado quitado")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Nada a receber")).toBeVisible({ timeout: 15_000 });

  // Comprovante: o link abre em outra sessão, sem login, só com o primeiro nome do cliente
  await page.goto("/vendas");
  await page.getByRole("button", { name: "Abrir venda 1" }).click();
  const detalhe = page.getByRole("dialog", { name: "Venda #1" });
  await expect(detalhe.getByText("Quitado")).toBeVisible({ timeout: 15_000 });
  const href = await detalhe.getByRole("link", { name: "Comprovante" }).getAttribute("href");
  expect(href).toMatch(/\/r\/[0-9a-f]{64}$/);

  const anonimo = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const publica = await anonimo.newPage();
  await publica.goto(href!);
  await expect(publica.getByRole("heading", { name: "Loja do Fiado" })).toBeVisible({ timeout: 15_000 });
  await expect(publica.getByText("Caneca verde")).toBeVisible();
  await expect(publica.getByText(/Ana\b/)).toBeVisible();
  await expect(publica.getByText("Lima")).toHaveCount(0);
  await expect(publica.getByText("14991121573")).toHaveCount(0);
  const errada = await publica.goto(href!.replace(/[0-9a-f]{4}$/, "0000"));
  expect(errada?.status()).toBe(404);
  await anonimo.close();
});

// A venda a receber se resolve na própria tela de vendas: desmarca "Já recebi", depois marca como recebida.
test("venda a receber vira recebida pelo detalhe", async ({ page }) => {
  await contaComEmpresa(page, unique("areceber"), "Loja A Receber");
  await page.goto("/produtos?novo=1");
  const prod = page.getByRole("dialog");
  await prod.getByLabel("Nome").fill("Quadro");
  await prod.getByLabel("Preço de venda").fill("80");
  await prod.getByLabel("Quantidade em estoque hoje").fill("2");
  await prod.getByRole("button", { name: /^Cadastrar/ }).click();
  await expect(page.getByRole("cell", { name: /^Quadro/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/vendas?nova=1");
  const venda = page.getByRole("dialog", { name: "Registrar venda" });
  await venda.locator("#sale-product").click();
  await page.getByRole("option", { name: /Quadro/ }).click();
  await venda.getByText("Já recebi o pagamento").click();
  await expect(venda.getByRole("radio", { name: "Fiado" })).toBeChecked();
  await venda.locator("#sale-customer").click();
  await page.getByRole("button", { name: /Cadastrar cliente novo/ }).click();
  const cliente = page.getByRole("dialog", { name: "Cliente novo" });
  await cliente.getByLabel("Nome").fill("Bia Souza");
  await cliente.getByRole("button", { name: "Cadastrar cliente" }).click();
  await expect(venda.locator("#sale-customer")).toContainText("Bia Souza", { timeout: 15_000 });
  await venda.getByRole("button", { name: /^Confirmar/ }).click();
  await expect(page.getByText("Venda #1 registrada")).toBeVisible({ timeout: 15_000 });

  const linha = page.getByRole("row", { name: /Bia Souza/ });
  await expect(linha).toContainText("A receber", { timeout: 15_000 });
  await page.getByRole("button", { name: "Abrir venda 1" }).click();
  await page.getByRole("dialog", { name: "Venda #1" }).getByRole("button", { name: "Marcar como recebida" }).click();
  await expect(page.getByText("Pagamento recebido")).toBeVisible({ timeout: 15_000 });
  await expect(linha).toContainText("Recebida", { timeout: 15_000 });
});
