"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ACCESS_PROFILES,
  ACCESS_SCREENS,
  ACTION_LABEL,
  PROFILE_HINT,
  PROFILE_LABEL,
  SCREEN_ACTIONS,
  SCREEN_LABEL,
  SPECIAL_LABEL,
  SPECIAL_PERMS,
  presetFor,
  profileOf,
  toggleAction,
  type AccessProfile,
  type MemberPermissions,
} from "@evo/core";
import { DataError, useFeature, useSetMemberAccess, type TeamMember } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Callout } from "@/components/ui/primitives";

/** Matriz de permissões por tela (ver, criar, editar, excluir). Tirar "ver" tira a tela inteira. */
export function PermMatrix({ value, onChange }: { value: MemberPermissions; onChange: (p: MemberPermissions) => void }) {
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-[14px] border border-[var(--line-light)]">
        <table className="w-full min-w-[460px] text-[14px]">
          <caption className="sr-only">Permissões por tela</caption>
          <thead className="bg-lav-clara/60 text-ink-soft">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-normal">
                Tela
              </th>
              {SCREEN_ACTIONS.map((a) => (
                <th key={a} scope="col" className="px-2 py-2 text-center font-normal">
                  {ACTION_LABEL[a]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ACCESS_SCREENS.map((s) => (
              <tr key={s} className="border-t border-[var(--line-light)]">
                <th scope="row" className="px-3 py-1.5 text-left font-normal text-ink">
                  {SCREEN_LABEL[s]}
                </th>
                {SCREEN_ACTIONS.map((a) => {
                  const on = value.screens[s]?.includes(a) ?? false;
                  return (
                    <td key={a} className="px-2 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => onChange(toggleAction(value, s, a, !on))}
                        aria-label={`${ACTION_LABEL[a]} em ${SCREEN_LABEL[s]}`}
                        className="h-[18px] w-[18px] cursor-pointer accent-[var(--brand)]"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="t-h6 mb-2 text-ink">Permissões especiais</legend>
        {SPECIAL_PERMS.map((p) => (
          <label key={p} className="flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--line-light)] bg-white p-3">
            <input
              type="checkbox"
              className="mt-0.5 h-[18px] w-[18px] accent-[var(--brand)]"
              checked={value.special[p]}
              onChange={(e) => onChange({ screens: value.screens, special: { ...value.special, [p]: e.target.checked } })}
            />
            <span>
              <span className="block text-[14px] font-medium text-ink">{SPECIAL_LABEL[p].label}</span>
              <span className="t-caption block text-ink-soft">{SPECIAL_LABEL[p].hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

/** Acesso de um funcionário: perfil pronto e ajuste fino (ADR 0030). Só o dono abre. */
export function MemberAccessModal({ companyId, member, onClose }: { companyId: string; member: TeamMember | null; onClose: () => void }) {
  const allowed = useFeature("perfis-acesso");
  const save = useSetMemberAccess(companyId);
  const [profile, setProfile] = useState<AccessProfile>("seller");
  const [perms, setPerms] = useState<MemberPermissions>(presetFor("seller"));
  const [error, setError] = useState("");

  // Abriu para outra pessoa: recomeça do acesso dela (ajuste de estado no render, sem efeito).
  const [base, setBase] = useState<TeamMember | null>(null);
  if (member && member !== base) {
    setBase(member);
    setProfile(member.profile);
    setPerms(member.permissions);
    setError("");
  }

  const name = member ? member.name || member.email : "";

  const onSave = async () => {
    if (!member) return;
    setError("");
    try {
      await save.mutateAsync({ userId: member.userId, profile, permissions: perms });
      toast.success(`Acesso de ${name} salvo. Vale no próximo carregamento da tela dele.`);
      onClose();
    } catch (e) {
      setError(e instanceof DataError ? e.message : "Não deu para salvar agora. Tente de novo em instantes.");
    }
  };

  return (
    <Modal
      open={!!member}
      onClose={onClose}
      size="lg"
      title={`Acesso de ${name}`}
      description="O perfil preenche as permissões. Mexeu em alguma? Vira Personalizado."
      footer={
        allowed ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" loading={save.isPending} onClick={onSave}>
              Salvar acesso
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        )
      }
    >
      {!allowed ? (
        <Callout tone="info" title="Perfis de acesso fazem parte do plano Completo" action={<Link href="/planos" className="font-medium underline">Ver planos</Link>}>
          No seu plano, todo funcionário entra como Vendedor: vende, cadastra clientes e consulta produtos e estoque.
        </Callout>
      ) : (
        <div className="space-y-5">
          <Field label="Perfil de acesso" htmlFor="acesso-perfil" hint={PROFILE_HINT[profile]}>
            <Select
              id="acesso-perfil"
              value={profile}
              onChange={(e) => {
                const p = e.target.value as AccessProfile;
                setProfile(p);
                if (p !== "custom") setPerms(presetFor(p));
              }}
            >
              {ACCESS_PROFILES.map((p) => (
                <option key={p} value={p}>
                  {PROFILE_LABEL[p]}
                </option>
              ))}
            </Select>
          </Field>
          <PermMatrix
            value={perms}
            onChange={(p) => {
              setPerms(p);
              setProfile(profileOf(p));
            }}
          />
          <p className="t-caption text-ink-soft">Equipe e folha, planos e configurações da empresa ficam só com você.</p>
          {error && (
            <p role="alert" className="text-[14px] text-erro-ink">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
