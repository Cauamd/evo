'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Compass,
  Download,
  FileSpreadsheet,
  History,
  ListChecks,
  LogOut,
  Rocket,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/store/auth';
import { useUI } from '@/lib/store/ui';
import { maskPhone, onlyDigits } from '@/lib/format';
import { ModulesCard } from '@/components/features/team/ModulesCard';
import { TeamCard } from '@/components/features/team/TeamCard';
import { CategoriesManager } from '@/components/features/settings/CategoriesManager';
import { CompanyRulesCard } from '@/components/features/settings/CompanyRulesCard';
import { GatewayCard } from '@/components/features/settings/GatewayCard';
import { DataPrivacyCard } from '@/components/features/settings/DataPrivacyCard';
import { CompanyProfileCard } from '@/components/features/settings/CompanyProfileCard';
import { SecurityTab } from '@/components/features/settings/SecurityTab';
import { useModules, usePermissions } from '@evo/data';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import {
  Card,
  CardHeader,
  PageHeader,
  PageSkeleton,
  SectionTag,
  Stagger,
  StaggerItem,
  Tabs,
} from '@/components/ui/primitives';

function Profile() {
  const session = useAuth((s) => s.session)!;
  const updateProfile = useAuth((s) => s.updateProfile);
  const [v, setV] = useState({
    name: session.name,
    email: session.email,
    phone: session.phone,
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (v.name.trim().length < 3) er.name = 'Digite seu nome completo';
    if (!/^\S+@\S+\.\S+$/.test(v.email)) er.email = 'Esse e-mail parece incompleto';
    if (v.phone && onlyDigits(v.phone).length < 10) er.phone = 'Telefone com DDD';
    setErr(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 400));
    updateProfile({ ...v, name: v.name.trim() });
    setSaving(false);
    toast.success('Dados salvos');
  };
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<User className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Seu perfil"
        subtitle="Seus dados de acesso. Os da empresa ficam logo abaixo."
      />
      <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Seu nome" htmlFor="cfg-name" error={err.name}>
          <Input
            id="cfg-name"
            value={v.name}
            onChange={(e) => setV({ ...v, name: e.target.value })}
            invalid={!!err.name}
          />
        </Field>
        <Field label="E-mail" htmlFor="cfg-email" error={err.email}>
          <Input
            id="cfg-email"
            type="email"
            value={v.email}
            onChange={(e) => setV({ ...v, email: e.target.value })}
            invalid={!!err.email}
          />
        </Field>
        <Field label="WhatsApp" htmlFor="cfg-phone" error={err.phone}>
          <Input
            id="cfg-phone"
            type="tel"
            className="t-data"
            value={v.phone}
            onChange={(e) => setV({ ...v, phone: maskPhone(e.target.value) })}
            invalid={!!err.phone}
          />
        </Field>
        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" variant="primary" loading={saving}>
            Salvar
          </Button>
        </div>
      </form>
    </Card>
  );
}

type Aba = 'geral' | 'seguranca';

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsPageInner />
    </Suspense>
  );
}

function SettingsPageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const set = useUI((s) => s.set);
  const logout = useAuth((s) => s.logout);
  const { isOwner } = usePermissions();
  const { has } = useModules();
  const aba: Aba = isOwner && params.get('aba') === 'seguranca' ? 'seguranca' : 'geral';

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader
          tag={<SectionTag>Configurações</SectionTag>}
          first="Configurações."
          second="Sua conta, seu plano e seus dados."
        />
      </StaggerItem>
      {isOwner && (
        <StaggerItem>
          <Tabs
            id="config-abas"
            value={aba}
            onChange={(v: Aba) =>
              router.replace(v === 'seguranca' ? '/configuracoes?aba=seguranca' : '/configuracoes')
            }
            items={[
              { value: 'geral', label: 'Geral' },
              { value: 'seguranca', label: 'Segurança' },
            ]}
          />
        </StaggerItem>
      )}
      {aba === 'seguranca' ? (
        <StaggerItem>
          <SecurityTab />
        </StaggerItem>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          <StaggerItem>
            <Profile />
          </StaggerItem>
          <StaggerItem className="space-y-5">
            <Card className="p-5 sm:p-6">
              <CardHeader
                icon={<Compass className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title="Ajuda"
                subtitle="Reveja o passo a passo quando quiser."
              />
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={<Compass className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => {
                    set({ tourOpen: true });
                    router.push('/dashboard');
                  }}
                >
                  Rever tour de boas-vindas
                </Button>
                <Button
                  variant="secondary"
                  icon={<ListChecks className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => {
                    set({ checklistHidden: false, checklistCollapsed: false });
                    toast('Primeiros passos de volta no Dashboard');
                  }}
                >
                  Mostrar primeiros passos
                </Button>
                {(has('products') || has('customers')) && (
                  <Button
                    variant="secondary"
                    icon={<FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />}
                    onClick={() => router.push('/importar')}
                  >
                    Importar planilha
                  </Button>
                )}
                {isOwner && (
                  <Button
                    variant="secondary"
                    icon={<Rocket className="h-4 w-4" strokeWidth={1.75} />}
                    onClick={() => router.push('/comecar')}
                  >
                    Abrir início guiado
                  </Button>
                )}
              </div>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
                <dt>
                  <kbd className="t-tag rounded-[6px] border border-indigo/20 px-1.5 py-0.5">
                    Ctrl K
                  </kbd>
                </dt>
                <dd className="text-ink-soft">Buscar e ações rápidas</dd>
                <dt>
                  <kbd className="t-tag rounded-[6px] border border-indigo/20 px-1.5 py-0.5">[</kbd>
                </dt>
                <dd className="text-ink-soft">Recolher ou abrir o menu</dd>
                <dt>
                  <kbd className="t-tag rounded-[6px] border border-indigo/20 px-1.5 py-0.5">
                    Esc
                  </kbd>
                </dt>
                <dd className="text-ink-soft">Fechar janelas</dd>
              </dl>
            </Card>
          </StaggerItem>
          <StaggerItem className="xl:col-span-2">
            <CompanyProfileCard />
          </StaggerItem>
          <StaggerItem className="xl:col-span-2">
            <ModulesCard />
          </StaggerItem>
          <StaggerItem className="xl:col-span-2">
            <TeamCard />
          </StaggerItem>
          {isOwner && (
            <StaggerItem className="xl:col-span-2">
              <CompanyRulesCard />
            </StaggerItem>
          )}
          {isOwner && (
            <StaggerItem className="xl:col-span-2">
              <GatewayCard />
            </StaggerItem>
          )}
          <StaggerItem className="xl:col-span-2">
            <Card className="p-5 sm:p-6">
              <CardHeader
                icon={<Download className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title="Assinatura e dados"
                subtitle="Teste grátis, vencimento e exportação dos seus dados em planilha."
              />
              <div className="mt-5">
                <Button variant="secondary" href="/assinatura">
                  Abrir minha assinatura
                </Button>
              </div>
            </Card>
          </StaggerItem>
          <StaggerItem className="xl:col-span-2">
            <DataPrivacyCard />
          </StaggerItem>
          {isOwner && (
            <StaggerItem className="xl:col-span-2">
              <Card className="p-5 sm:p-6">
                <CardHeader
                  icon={<History className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                  title="Registro de alterações"
                  subtitle="Quem cancelou vendas, ajustou estoque, mudou preços e permissões. Só o dono vê."
                />
                <div className="mt-5">
                  <Button variant="secondary" href="/auditoria">
                    Abrir o registro
                  </Button>
                </div>
              </Card>
            </StaggerItem>
          )}
          {has('products') && (
            <StaggerItem className="xl:col-span-2">
              <CategoriesManager />
            </StaggerItem>
          )}
          <StaggerItem className="xl:col-span-2">
            <Card className="p-5 sm:p-6">
              <CardHeader
                icon={<LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                title="Sessão"
                subtitle="Seus dados ficam salvos na nuvem."
              />
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  icon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => {
                    logout();
                    router.replace('/login');
                  }}
                >
                  Sair da conta
                </Button>
              </div>
            </Card>
          </StaggerItem>
        </div>
      )}
    </Stagger>
  );
}
