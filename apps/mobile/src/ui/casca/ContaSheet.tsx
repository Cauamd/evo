import { useAuth, useCompany } from '@evo/data';
import { useRouter } from 'expo-router';
import { Check, LogOut, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Botao, Icone, Sheet, Texto } from '@/ui/evo';

/** Nome do usuário para o avatar e a saudação (nome do cadastro, senão o e-mail). */
export function nomeDoUsuario(user: { email?: string | undefined; user_metadata?: Record<string, unknown> } | null | undefined): string {
  const nome = user?.user_metadata?.name;
  return typeof nome === 'string' && nome.trim() ? nome.trim() : (user?.email ?? '');
}

/** Duas letras para o avatar: primeira do primeiro nome e primeira do último. */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'E';
  const primeira = partes[0]?.[0] ?? '';
  const ultima = partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? '') : '';
  return (primeira + ultima).toUpperCase();
}

/** Folha do avatar: quem está logado, troca de empresa e sair. */
export function ContaSheet({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { companies, active, setActive } = useCompany();
  const nome = nomeDoUsuario(user);
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} escura titulo={nome || 'Sua conta'} descricao={user?.email ?? undefined}>
      <View className="gap-2">
        <Texto v="tag" cor="lavSuave">
          Empresas
        </Texto>
        {companies.map((c) => {
          const ativa = c.id === active?.id;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: ativa }}
              onPress={() => {
                setActive(c.id);
                aoFechar();
              }}
              className={`min-h-touch flex-row items-center gap-3 rounded-dd border px-4 py-3 ${ativa ? 'border-lav-deco bg-surface-2' : 'border-line'}`}>
              <View className="flex-1">
                <Texto v="corpo" cor="lavClara" peso={ativa ? 500 : 400} numberOfLines={1}>
                  {c.name}
                </Texto>
                <Texto v="legenda" cor="lavSuave">
                  {c.role === 'owner' ? 'Você é o dono' : 'Funcionário'}
                </Texto>
              </View>
              {ativa ? <Icone icone={Check} tamanho={20} cor="lavDeco" /> : null}
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            aoFechar();
            router.push(rota('/empresa'));
          }}
          className="min-h-touch flex-row items-center gap-3 rounded-dd border border-dashed border-line px-4 py-3 active:bg-surface-2">
          <Icone icone={Plus} tamanho={20} cor="lavSuave" />
          <Texto v="corpo" cor="lavSuave">
            Nova empresa ou convites
          </Texto>
        </Pressable>
      </View>
      <View className="mt-4">
        <Botao
          titulo="Sair da conta"
          variante="escuro"
          tamanho="lg"
          cheio
          icone={LogOut}
          onPress={() => {
            aoFechar();
            void signOut();
          }}
        />
      </View>
    </Sheet>
  );
}
