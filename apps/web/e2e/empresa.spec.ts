import { expect, test } from "@playwright/test";
import { abrirMenuDaConta, contaComEmpresa, entrar, limparSessao, linkDoEmail, novaPagina, SENHA, unique, APP_URL } from "./helpers";

test("duas empresas não enxergam uma à outra", async ({ browser }) => {
  const ana = await novaPagina(browser);
  const bruno = await novaPagina(browser);
  await contaComEmpresa(ana, unique("ana"), "Loja da Ana");
  await contaComEmpresa(bruno, unique("bruno"), "Padaria do Bruno");

  await abrirMenuDaConta(ana);
  const listaAna = ana.getByRole("list", { name: /trocar de empresa/i });
  await expect(listaAna.getByRole("button", { name: /Loja da Ana/ })).toBeVisible();
  await expect(ana.getByText("Padaria do Bruno")).toHaveCount(0);

  await abrirMenuDaConta(bruno);
  const listaBruno = bruno.getByRole("list", { name: /trocar de empresa/i });
  await expect(listaBruno.getByRole("button", { name: /Padaria do Bruno/ })).toBeVisible();
  await expect(bruno.getByText("Loja da Ana")).toHaveCount(0);

  // O dono da Padaria também não vê convites nem equipe da Loja da Ana
  await bruno.goto("/configuracoes");
  await expect(bruno.getByRole("heading", { name: "Usuários e convites" })).toBeVisible();
  await expect(bruno.getByText(/ana-/)).toHaveCount(0);
});

test("dono convida um funcionário novo por e-mail: ele define a senha, aceita e entra só na empresa", async ({ browser }) => {
  const donoEmail = unique("dono");
  const staffEmail = unique("staff");
  const dono = await novaPagina(browser);
  await contaComEmpresa(dono, donoEmail, "Loja do Dono");

  await dono.goto("/configuracoes");
  await dono.getByLabel(/convidar funcionário/i).fill(staffEmail);
  await dono.getByRole("button", { name: /enviar convite/i }).click();
  await expect(dono.getByText(staffEmail)).toBeVisible({ timeout: 20_000 });

  // a pessoa recebe o e-mail de convite, define a senha e aceita
  const staff = await novaPagina(browser);
  await staff.goto(await linkDoEmail(staffEmail, /invite|convite/i));
  await expect(staff).toHaveURL(/\/nova-senha/, { timeout: 20_000 });
  await staff.getByLabel("Senha nova").fill(SENHA);
  await staff.getByLabel("Repita a senha").fill(SENHA);
  await staff.getByRole("button", { name: /salvar senha nova/i }).click();
  await expect(staff).toHaveURL(/\/empresa/, { timeout: 20_000 });
  await expect(staff.getByText("Loja do Dono")).toBeVisible();
  await staff.getByRole("button", { name: /^entrar$/i }).click();
  await expect(staff).toHaveURL(APP_URL, { timeout: 20_000 });

  // funcionário não vê a equipe
  await staff.goto("/configuracoes");
  await expect(staff.getByRole("heading", { name: "Usuários e convites" })).toHaveCount(0);

  // o dono vê o funcionário na equipe
  await dono.reload();
  await expect(dono.getByRole("list", { name: "Membros" }).getByText(staffEmail).first()).toBeVisible({ timeout: 20_000 });

  // F4 T2: o dono muda o perfil de acesso do funcionário (teste grátis = Deluxe, perfis liberados)
  await dono.getByRole("button", { name: /^Acesso de / }).first().click();
  await dono.getByLabel("Perfil de acesso").selectOption({ label: "Caixa" });
  await dono.getByRole("button", { name: "Salvar acesso" }).click();
  await expect(dono.getByRole("list", { name: "Membros" }).getByText("Caixa", { exact: true })).toBeVisible({ timeout: 20_000 });
});

test("convite para quem já tem conta aparece ao entrar e a pessoa passa a ter duas empresas", async ({ browser }) => {
  const outroEmail = unique("outro");
  const dono = await novaPagina(browser);
  await contaComEmpresa(dono, unique("dono"), "Loja do Dono");
  const outro = await novaPagina(browser);
  await contaComEmpresa(outro, outroEmail, "Meu Ateliê");

  await dono.goto("/configuracoes");
  await dono.getByLabel(/convidar funcionário/i).fill(outroEmail);
  await dono.getByRole("button", { name: /enviar convite/i }).click();
  await expect(dono.getByText(/já tem conta e vê o convite/i)).toBeVisible({ timeout: 20_000 });

  await limparSessao(outro);
  await entrar(outro, outroEmail);
  await expect(outro).toHaveURL(APP_URL, { timeout: 20_000 });
  await outro.goto("/empresa");
  await expect(outro.getByText("Loja do Dono")).toBeVisible({ timeout: 20_000 });
  await outro.getByRole("button", { name: /^entrar$/i }).click();
  await expect(outro).toHaveURL(APP_URL, { timeout: 20_000 });

  await abrirMenuDaConta(outro);
  const lista = outro.getByRole("list", { name: /trocar de empresa/i });
  await expect(lista.getByRole("button", { name: /Loja do Dono/ })).toBeVisible();
  await expect(lista.getByRole("button", { name: /Meu Ateliê/ })).toBeVisible();
});
