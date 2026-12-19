import { PAY_TYPE_LABEL, mascararTelefone, maskDocument, parseQuantity, type PayType } from '@evo/core';
import { useCompany, useInviteStaff, useLinkableMembers, useSaveEmployee, type Employee } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { avisar, Aviso, Botao, Campo, CampoMoeda, Card, Chips, Interruptor, Seletor, Sheet, Texto } from '@/ui/evo';

const digitos = (v: string) => v.replace(/\D/g, '');
const porcento = (v: string) => (v.trim() === '' ? 0 : (parseQuantity(v) ?? NaN));

const schema = z
  .object({
    name: z.string().trim().min(2, 'Diga o nome').max(120),
    role: z.string().trim().max(60),
    cpf: z.string().refine((v) => [0, 11].includes(digitos(v).length), 'CPF com 11 números'),
    phone: z.string().refine((v) => [0, 10, 11].includes(digitos(v).length), 'Telefone com DDD'),
    pixKey: z.string().trim().max(140),
    payType: z.enum(['monthly', 'daily', 'commission']),
    amountCents: z.number().min(0),
    commission: z.string().refine((v) => porcento(v) >= 0 && porcento(v) <= 100, 'Use um número de 0 a 100'),
    payDay: z.string().refine((v) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= 31, 'Use um dia de 1 a 31'),
    goalCents: z.number().min(0),
    active: z.boolean(),
    userId: z.string(),
    invite: z
      .string()
      .trim()
      .refine((v) => v === '' || z.email().safeParse(v).success, 'Confira o e-mail'),
  })
  .refine((v) => v.payType === 'commission' || v.amountCents > 0, { path: ['amountCents'], message: 'Diga o valor' });
type Valores = z.infer<typeof schema>;

const TIPOS: { id: PayType; rotulo: string }[] = (['monthly', 'daily', 'commission'] as const).map((id) => ({ id, rotulo: PAY_TYPE_LABEL[id] }));

/** Cadastro e edição do funcionário. Remonte com `key` a cada abertura. */
export function FichaFuncionario({ aberta, aoFechar, funcionario }: { aberta: boolean; aoFechar: () => void; funcionario: Employee | null }) {
  const { active } = useCompany();
  const salvar = useSaveEmployee();
  const convidar = useInviteStaff(active?.id ?? null);
  const { data: logins = [] } = useLinkableMembers();
  const [erro, setErro] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: funcionario?.name ?? '',
      role: funcionario?.role ?? '',
      cpf: maskDocument(funcionario?.cpf ?? ''),
      phone: mascararTelefone(funcionario?.phone ?? ''),
      pixKey: funcionario?.pixKey ?? '',
      payType: funcionario?.payType ?? 'monthly',
      amountCents: funcionario?.amountCents ?? 0,
      commission: String(funcionario?.commissionPct ?? 0).replace('.', ','),
      payDay: String(funcionario?.payDay ?? 5),
      goalCents: funcionario?.goalCents ?? 0,
      active: funcionario?.active ?? true,
      userId: funcionario?.userId ?? '',
      invite: '',
    },
  });
  const tipo = useWatch({ control, name: 'payType' });
  const login = useWatch({ control, name: 'userId' });

  const enviar = handleSubmit(async ({ invite, commission, payDay, ...v }) => {
    setErro('');
    try {
      await salvar.mutateAsync({
        ...(funcionario ? { id: funcionario.id } : {}),
        values: { ...v, commissionPct: porcento(commission), payDay: Number(payDay), amountCents: v.payType === 'commission' ? 0 : v.amountCents, userId: v.userId || null },
      });
    } catch (e) {
      return setErro(textoErro(e));
    }
    concluido();
    avisar(funcionario ? 'Funcionário salvo' : 'Funcionário cadastrado', funcionario ? {} : { detalhe: `${v.name.trim().split(' ')[0]}. Eu te lembro do pagamento na véspera.` });
    if (invite && !v.userId) {
      // A ficha já está salva: se o convite falhar, dá para convidar de novo em Acessos.
      try {
        await convidar.mutateAsync({ email: invite.toLowerCase(), redirectTo: Linking.createURL('/nova-senha') });
        avisar('Convite enviado', { detalhe: 'Quando a pessoa entrar, ligue o login dela a esta ficha.' });
      } catch (e) {
        avisar('O convite não saiu', { tom: 'erro', detalhe: textoErro(e) });
      }
    }
    aoFechar();
  });

  return (
    <Sheet
      aberta={aberta}
      aoFechar={aoFechar}
      cheia
      titulo={funcionario ? 'Editar funcionário' : 'Novo funcionário'}
      descricao="CPF e chave Pix ficam só com você."
      rodape={<Botao titulo={funcionario ? 'Salvar' : 'Cadastrar'} tamanho="lg" cheio carregando={isSubmitting} onPress={() => void enviar()} />}>
      <View className="gap-4">
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
        <Controller control={control} name="name" render={({ field }) => <Campo ref={field.ref} rotulo="Nome" value={field.value} onChangeText={field.onChange} placeholder="Ana Souza" erro={errors.name?.message} />} />
        <Controller control={control} name="role" render={({ field }) => <Campo ref={field.ref} rotulo="Função (opcional)" value={field.value} onChangeText={field.onChange} placeholder="Atendente" erro={errors.role?.message} />} />
        <Controller
          control={control}
          name="cpf"
          render={({ field }) => <Campo ref={field.ref} rotulo="CPF (opcional)" mono keyboardType="number-pad" maxLength={14} value={field.value} onChangeText={(t) => field.onChange(maskDocument(t))} placeholder="000.000.000-00" erro={errors.cpf?.message} />}
        />
        <Controller
          control={control}
          name="phone"
          render={({ field }) => <Campo ref={field.ref} rotulo="Telefone (opcional)" mono keyboardType="phone-pad" value={field.value} onChangeText={(t) => field.onChange(mascararTelefone(t))} placeholder="(14) 99999-9999" erro={errors.phone?.message} />}
        />
        <Controller
          control={control}
          name="pixKey"
          render={({ field }) => <Campo ref={field.ref} rotulo="Chave Pix (opcional)" autoCapitalize="none" value={field.value} onChangeText={field.onChange} placeholder="CPF, e-mail, telefone ou aleatória" dica="Fica à mão na hora de pagar" erro={errors.pixKey?.message} />}
        />
        <View className="gap-1.5">
          <Texto v="corpo" peso={500} style={{ fontSize: 14 }}>
            Como recebe
          </Texto>
          <Controller control={control} name="payType" render={({ field }) => <Chips rotulo="Como recebe" quebrar valor={field.value} onChange={field.onChange} opcoes={TIPOS} />} />
        </View>
        {tipo !== 'commission' ? (
          <Controller
            control={control}
            name="amountCents"
            render={({ field }) => <CampoMoeda ref={field.ref} rotulo={tipo === 'monthly' ? 'Salário do mês' : 'Valor da diária'} valor={field.value} onChange={field.onChange} erro={errors.amountCents?.message} />}
          />
        ) : null}
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Controller
              control={control}
              name="commission"
              render={({ field }) => <Campo ref={field.ref} rotulo="Comissão (%)" mono keyboardType="decimal-pad" selectTextOnFocus value={field.value} onChangeText={field.onChange} erro={errors.commission?.message} />}
            />
          </View>
          <View className="flex-1">
            <Controller
              control={control}
              name="payDay"
              render={({ field }) => <Campo ref={field.ref} rotulo="Dia do pagamento" mono keyboardType="number-pad" maxLength={2} selectTextOnFocus value={field.value} onChangeText={field.onChange} erro={errors.payDay?.message} />}
            />
          </View>
        </View>
        <Controller control={control} name="goalCents" render={({ field }) => <CampoMoeda ref={field.ref} rotulo="Meta de vendas do mês (opcional)" valor={field.value} onChange={field.onChange} />} />
        <Controller control={control} name="active" render={({ field }) => <Interruptor rotulo="Ativo" dica="Aparece na agenda e nos lembretes" valor={field.value} onChange={field.onChange} />} />

        <Card className="gap-4">
          <View>
            <Texto v="h4">Acesso ao sistema</Texto>
            <Texto v="legenda" cor="inkSoft">
              Ligue a ficha ao login: as vendas da pessoa entram na comissão e no painel dela.
            </Texto>
          </View>
          <Controller
            control={control}
            name="userId"
            render={({ field }) => (
              <Seletor rotulo="Entra no sistema como" valor={field.value} onChange={field.onChange} opcoes={[{ id: '', rotulo: 'Ainda não entra' }, ...logins.map((m) => ({ id: m.userId, rotulo: m.label }))]} />
            )}
          />
          {!login ? (
            <Controller
              control={control}
              name="invite"
              render={({ field }) => (
                <Campo
                  ref={field.ref}
                  rotulo="Convidar por e-mail (opcional)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={field.value}
                  onChangeText={field.onChange}
                  placeholder="pessoa@email.com"
                  dica="Ela recebe o convite, cria a senha e você liga o login aqui."
                  erro={errors.invite?.message}
                />
              )}
            />
          ) : null}
        </Card>
      </View>
    </Sheet>
  );
}
