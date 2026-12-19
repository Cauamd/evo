import { expect, test } from "@playwright/test";
import { APP_URL, SENHA, contaComEmpresa, entrar, limparSessao, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Fase 4 (T14): o teste grátis vale como Deluxe. A cobrança pelo Asaas fica de fora até haver a chave de teste.
test("deluxe: cadastra a segunda unidade", async ({ page }) => {
  await contaComEmpresa(page, unique("unidade"), "Loja das Unidades");
  await page.goto("/unidades");
  await expect(page.getByText("Unidade principal").first()).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "Nova unidade" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nome").fill("Loja do Centro");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Unidade criada")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Loja do Centro").first()).toBeVisible();
});

test("deluxe: meu perfil troca a senha conferindo a atual", async ({ page }) => {
  const email = unique("senha");
  await contaComEmpresa(page, email, "Loja da Senha");
  await page.goto("/perfil");

  await page.getByLabel("Senha atual", { exact: true }).fill("senha-errada-1");
  await page.getByLabel("Senha nova", { exact: true }).fill("senha-nova-456");
  await page.getByLabel("Repita a senha nova", { exact: true }).fill("senha-nova-456");
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("A senha atual não confere.")).toBeVisible({ timeout: 15_000 });

  await page.getByLabel("Senha atual", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("Senha trocada")).toBeVisible({ timeout: 15_000 });

  await limparSessao(page);
  await entrar(page, email, "senha-nova-456");
  await expect(page).toHaveURL(APP_URL, { timeout: 20_000 });
});

test("deluxe: configurações em abas e chamado no suporte", async ({ page }) => {
  await contaComEmpresa(page, unique("suporte"), "Loja do Suporte");
  await page.goto("/configuracoes");
  await page.getByRole("tab", { name: "Cobrança" }).click();
  await expect(page).toHaveURL(/aba=cobranca/);
  await page.getByRole("tab", { name: "Segurança" }).click();
  await expect(page).toHaveURL(/aba=seguranca/);

  await page.goto("/suporte");
  await page.getByRole("button", { name: "Abrir chamado" }).first().click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Assunto").fill("Dúvida no fiado");
  await form.getByLabel("O que aconteceu?").fill("Não achei onde marcar a venda como fiado.");
  await form.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(/Chamado nº 1 aberto/)).toBeVisible({ timeout: 15_000 });
});

test("deluxe: importa o extrato, cria um lançamento e ignora outro", async ({ page }) => {
  await contaComEmpresa(page, unique("extrato"), "Loja do Extrato");
  await page.goto("/conciliacao");
  await expect(page.getByText("Nenhum extrato importado")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Arquivo do extrato").setInputFiles("public/exemplos/extrato.ofx");
  await expect(page.getByText(/lançamentos? importados?/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("listbox", { name: "Lançamentos do extrato" }).getByRole("option").first()).toBeVisible();

  await page.getByRole("button", { name: "Criar lançamento" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Criar e conciliar" }).click();
  await expect(page.getByText("Lançamento criado e conciliado")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Ignorar" }).click();
  await expect(page.getByRole("radio", { name: /Ignorados\s*1/ })).toBeVisible({ timeout: 15_000 });
});
