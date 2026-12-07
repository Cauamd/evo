import { MODULES, activeDependents, missingDependencies, type ModuleKey } from '@evo/core';
import { AuthError, useCompany, useModules, useSetModule } from '@evo/data';
import { Link } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aviso, LinkTexto } from '@/ui/primitives';

/** Liga e desliga módulos. Só o dono muda; desligar não apaga dados. */
export default function Modulos() {
  const { active } = useCompany();
  const { modules, loading, error, refetch } = useModules();
  const mudar = useSetModule();
  const [mensagem, setMensagem] = useState('');
  const dono = active?.role === 'owner';

  const alternar = (key: ModuleKey, ligar: boolean) => {
    setMensagem('');
    mudar.mutate({ key, enabled: ligar }, { onError: (e) => setMensagem(e instanceof AuthError ? e.message : 'Não deu para mudar o módulo agora.') });
  };

  return (
    <SafeAreaView className="flex-1 bg-base">
      <ScrollView contentContainerClassName="gap-4 px-6 py-8">
        <View className="gap-1">
          <Text accessibilityRole="header" className="text-[28px] font-bold text-lav-clara">
            Módulos
          </Text>
          <Text className="text-[16px] text-lav-suave">{dono ? 'Escolha o que aparece no menu. Desligar não apaga nada.' : 'Só o dono da empresa liga e desliga módulos.'}</Text>
        </View>

        {mensagem ? <Aviso tom="erro" texto={mensagem} /> : null}
        {loading ? <Text className="text-[15px] text-lav-suave">Carregando…</Text> : null}
        {error ? (
          <>
            <Aviso tom="erro" texto="Não deu para carregar os módulos agora." />
            <LinkTexto texto="Tentar de novo" onPress={refetch} />
          </>
        ) : null}

        {!loading && !error
          ? MODULES.map((m) => {
              const ligado = modules.includes(m.key);
              const falta = ligado ? [] : missingDependencies(m.key, modules);
              const dependentes = ligado ? activeDependents(m.key, modules) : [];
              const bloqueado = falta.length > 0 || dependentes.length > 0;
              const dica = falta.length
                ? `Ligue antes: ${falta.map((f) => f.label).join(', ')}`
                : dependentes.length
                  ? `Em uso por: ${dependentes.map((d) => d.label).join(', ')}`
                  : m.description;
              return (
                <View key={m.key} className="min-h-touch flex-row items-center gap-3 border-b border-border-strong/50 py-2">
                  <View className="flex-1">
                    <Text className="text-[16px] text-lav-clara">{m.label}</Text>
                    <Text className="text-[13px] text-lav-suave">{dica}</Text>
                  </View>
                  <Switch
                    accessibilityLabel={`${m.label}: ${ligado ? 'ligado' : 'desligado'}`}
                    value={ligado}
                    disabled={!dono || bloqueado || mudar.isPending}
                    onValueChange={(v) => alternar(m.key, v)}
                  />
                </View>
              );
            })
          : null}

        <Link href="/" asChild>
          <LinkTexto texto="Voltar ao início" onPress={() => {}} />
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}
