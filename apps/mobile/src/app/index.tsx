import { useAuth, useCompany } from '@evo/data';
import { Link } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Botao, LinkTexto, Pilula, Secao } from '@/ui/primitives';

// Tela provisória da Fase 0: o menu por módulos chega na T7.
export default function Inicio() {
  const { user, signOut } = useAuth();
  const { companies, active, setActive } = useCompany();
  const nome = typeof user?.user_metadata?.name === 'string' ? user.user_metadata.name : (user?.email ?? '');

  return (
    <SafeAreaView className="flex-1 bg-base">
      <ScrollView contentContainerClassName="gap-6 px-6 py-8">
        <View className="gap-1">
          <Text accessibilityRole="header" className="text-[28px] font-bold text-lav-clara">
            Olá, {nome.split(' ')[0]}
          </Text>
          <Text className="text-[16px] text-lav-suave">
            Empresa: <Text className="font-semibold text-lav-clara">{active?.name}</Text>
            {active?.role === 'owner' ? ' · você é o dono' : ' · funcionário'}
          </Text>
        </View>

        <Secao titulo="Suas empresas">
          <View className="flex-row flex-wrap gap-2">
            {companies.map((c) => (
              <Pilula key={c.id} texto={c.name} ativo={c.id === active?.id} onPress={() => setActive(c.id)} />
            ))}
          </View>
          <Link href="/empresa" asChild>
            <LinkTexto texto="Nova empresa ou convites" onPress={() => {}} />
          </Link>
        </Secao>

        {active?.role === 'owner' ? (
          <Link href="/equipe" asChild>
            <Botao titulo="Equipe e convites" variante="secundario" onPress={() => {}} />
          </Link>
        ) : null}

        <Botao titulo="Sair" variante="secundario" onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  );
}
