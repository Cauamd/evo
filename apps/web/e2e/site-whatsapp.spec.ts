import { expect, test } from "@playwright/test";
import { contaComEmpresa, unique } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

// Meu site: a pessoa responde o formulário e vai para o WhatsApp com tudo o que respondeu.
test("site: valida o formulário e abre o WhatsApp com as respostas", async ({ page, context }) => {
  // Não sai para a internet: só confere o endereço aberto.
  await context.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  await contaComEmpresa(page, unique("site"), "Doces da Lia");
  await page.goto("/site");

  const enviar = page.getByRole("button", { name: "Montar com a Evo no WhatsApp" }).first();
  await enviar.click();
  await expect(page.getByText("Conte em poucas palavras.")).toBeVisible();
  await expect(page.getByText("Informe um WhatsApp com DDD.")).toBeVisible();

  await page.getByRole("radio", { name: /Avançada/ }).click();
  await page.getByRole("radio", { name: /Sabor/ }).click();
  await page.getByLabel("O que você faz ou vende").fill("bolos & doces");
  await page.getByLabel("WhatsApp do botão").fill("14999998888");
  await page.getByLabel("Algo mais que a gente deve saber?").fill("Quero fotos grandes");

  const [popup] = await Promise.all([context.waitForEvent("page"), enviar.click()]);
  await popup.waitForURL(/wa\.me/);
  const texto = new URL(popup.url()).searchParams.get("text") ?? "";
  expect(texto).toContain("*Nome do negócio:* Doces da Lia");
  expect(texto).toContain("*O que faz / vende:* bolos & doces");
  expect(texto).toContain("Sabor");
  expect(texto).toContain("*WhatsApp do botão:* (14) 99999-8888");
  expect(texto).toContain("*Observações:* Quero fotos grandes");
  await popup.close();

  // As respostas ficam guardadas ao voltar.
  await page.reload();
  await expect(page.getByText(/Você chamou a Evo em/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("O que você faz ou vende")).toHaveValue("bolos & doces");
});
