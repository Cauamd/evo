import { expect, test } from "@playwright/test";
import path from "node:path";
import { cadastrar, contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

const csvProdutos = ["nome;preco;custo;estoque;categoria", "Camiseta preta;59,90;25;10;Camisetas", "Caneca;abc;;;", "Boné;45;;3;Acessórios"].join("\n");
const csvClientes = ["Nome,WhatsApp,Cidade", "Ana Lima,(14) 99112-1573,Marília", "Bia,123,"].join("\n");

test("dono novo passa pelo início guiado, importa planilhas e cai na primeira venda", async ({ page }) => {
  await cadastrar(page, unique());
  await page.getByLabel("Nome da empresa").fill("Loja Guiada");
  await page.getByRole("button", { name: /criar empresa/i }).click();
  // As perguntas sobre o negócio vêm antes; dá para pular
  await expect(page).toHaveURL(/\/bem-vindo/, { timeout: 20_000 });
  await page.getByRole("button", { name: "Pular por agora" }).click();
  await expect(page).toHaveURL(/\/comecar/, { timeout: 20_000 });

  // 1. Dados da empresa
  await page.getByLabel("Tipo de negócio").selectOption("commerce");
  await page.getByLabel("Telefone ou WhatsApp").fill("14991121573");
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  // 2. Módulos
  await expect(page.getByRole("heading", { name: "Módulos" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /continuar/i }).click();
  // 3. Primeiros cadastros: importar planilha de produtos
  await page.getByRole("button", { name: "Importar planilha" }).click();
  await expect(page).toHaveURL(/\/importar\?tipo=produtos/);
  await page.locator("#arquivo-planilha").setInputFiles({ name: "produtos.csv", mimeType: "text/csv", buffer: Buffer.from(csvProdutos) });
  await expect(page.getByText("2 prontas · 1 com problema")).toBeVisible();
  await expect(page.getByRole("row", { name: /Caneca/ })).toContainText("preço");
  await page.getByRole("button", { name: "Importar 2 produtos" }).click();
  await expect(page.getByText("2 produtos importados.")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Voltar ao início guiado" }).click();

  // Clientes
  await expect(page).toHaveURL(/\/comecar\?passo=3/);
  await page.getByRole("button", { name: "Importar clientes" }).click();
  await page.locator("#arquivo-planilha").setInputFiles({ name: "clientes.csv", mimeType: "text/csv", buffer: Buffer.from(csvClientes) });
  await page.getByRole("button", { name: "Importar 1 cliente" }).click();
  await expect(page.getByText("1 cliente importado.")).toBeVisible({ timeout: 15_000 });

  // Concluir leva à primeira venda; o saldo importado está lá
  await page.getByRole("button", { name: "Voltar ao início guiado" }).click();
  await expect(page.getByText("2 cadastrados até agora.")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Concluir e fazer a primeira venda" }).click();
  await expect(page.getByRole("dialog", { name: "Registrar venda" })).toBeVisible({ timeout: 15_000 });

  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Camiseta preta/ })).toContainText("10 un");
  await page.goto("/clientes");
  await expect(page.getByRole("cell", { name: /^Ana Lima/ })).toBeVisible();

  // Com o início guiado concluído, a raiz não volta mais para ele
  await page.goto("/");
  await expect(page).toHaveURL(/\/(vendas|produtos|clientes|dashboard)/, { timeout: 20_000 });
});

test("importa produtos de um arquivo Excel (.xlsx)", async ({ page }) => {
  await contaComEmpresa(page, unique(), "Loja do Excel");
  await page.goto("/produtos");
  await page.getByRole("button", { name: "Importar planilha" }).click();
  await expect(page).toHaveURL(/\/importar\?tipo=produtos/);
  await page.locator("#arquivo-planilha").setInputFiles(path.join(__dirname, "fixtures", "produtos.xlsx"));
  await expect(page.getByText("2 prontas · 0 com problema")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Importar 2 produtos" }).click();
  await expect(page.getByText("2 produtos importados.")).toBeVisible({ timeout: 15_000 });

  await page.goto("/estoque");
  await expect(page.getByRole("row", { name: /Caneca azul/ })).toContainText("4 un");
  await page.goto("/produtos");
  await page.getByRole("tab", { name: "Insumos" }).click();
  await expect(page.getByRole("row", { name: /Tinta branca/ })).toBeVisible();
});
