import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Teste da web (PUB-02, SEG-12, SEG-13): endereço errado mostra página em português, nunca o 404 em inglês.
test("links inválidos e endereços que não existem mostram 'Página não encontrada'", async ({ page }) => {
  for (const caminho of ["/r/abc", "/o/zzz", "/site/naoexiste", "/essa-pagina-nao-existe"]) {
    await page.goto(caminho);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("This page could not be found")).toHaveCount(0);
  }
});

test("cliente com id que não é uuid mostra 'Não achei esse cliente'", async ({ page }) => {
  await contaComEmpresa(page, unique("naoachei"), "Loja do 404");
  await page.goto("/clientes/abc");
  await expect(page.getByText("Não achei esse cliente")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Confira a internet/)).toHaveCount(0);
});
