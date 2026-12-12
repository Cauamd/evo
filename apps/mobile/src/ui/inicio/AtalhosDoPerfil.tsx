import { profileShortcuts } from '@evo/core';
import { useBusinessProfile, useFeature, useModules, useVocab } from '@evo/data';
import { useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Card, Icone, Texto } from '@/ui/evo';

/** "Para o seu momento": um atalho por dor marcada no perfil do negócio. Só no plano com dashboard completo. */
export function AtalhosDoPerfil() {
  const router = useRouter();
  const liberado = useFeature('dashboard-completo');
  const { data: perfil } = useBusinessProfile();
  const { modules } = useModules();
  const vocab = useVocab();
  if (!liberado || !perfil?.done) return null;
  const atalhos = profileShortcuts(perfil.pains, modules, vocab);
  if (atalhos.length === 0) return null;
  return (
    <View className="gap-2" accessibilityLabel="Para o seu momento">
      <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        Para o seu momento
      </Texto>
      {atalhos.map((a) => (
        <Pressable key={a.id} accessibilityRole="link" accessibilityLabel={`${a.title}. ${a.text}`} onPress={() => router.push(rota(a.href))}>
          <Card className="min-h-[56px] flex-row items-center gap-3">
            <View className="flex-1">
              <Texto v="corpo" peso={500}>
                {a.title}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                {a.text}
              </Texto>
            </View>
            <Icone icone={ArrowRight} cor="indigo" />
          </Card>
        </Pressable>
      ))}
    </View>
  );
}
