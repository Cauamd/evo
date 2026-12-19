import { Fingerprint } from 'lucide-react-native';
import { View } from 'react-native';

import { TEMPOS_BLOQUEIO, useBiometria } from '@/lib/biometria';
import { Chip, Icone, Interruptor, Texto, avisar } from '@/ui/evo';

import { GrupoAjustes } from './LinhaAjuste';

/** Segurança: desbloquear com digital ou rosto e depois de quanto tempo o app trava. Some onde não há biometria. */
export function SecaoSeguranca() {
  const bio = useBiometria();
  if (!bio.suportada) return null;
  const mudar = (v: boolean) =>
    void bio.definir(v).then(
      (ok) => avisar(ok ? (v ? 'Biometria ativada neste aparelho' : 'Biometria desativada neste aparelho') : 'Não deu para confirmar a biometria', { tom: ok ? 'sucesso' : 'erro' }),
      () => avisar('Não deu para mudar agora', { tom: 'erro' }),
    );
  return (
    <GrupoAjustes titulo="Segurança">
      <View className="flex-row items-center gap-3 px-4 py-2">
        <View className="h-9 w-9 items-center justify-center rounded-[10px] bg-lav-clara">
          <Icone icone={Fingerprint} tamanho={20} cor="indigo" />
        </View>
        <View className="min-w-0 flex-1">
          <Interruptor
            rotulo="Desbloquear com biometria"
            dica={bio.disponivel ? (bio.ativada ? 'Ativa: o app pede digital ou rosto ao abrir' : 'Digital ou rosto deste aparelho') : 'Cadastre uma digital ou rosto nas configurações do celular'}
            valor={bio.ativada}
            onChange={mudar}
            desabilitado={!bio.disponivel}
          />
        </View>
      </View>
      <View className="gap-3 px-4 py-3">
        <Texto v="corpo" style={{ fontSize: 15 }}>
          Bloquear o app após
        </Texto>
        <View accessibilityRole="radiogroup" accessibilityLabel="Bloquear o app após" className="flex-row flex-wrap gap-2">
          {TEMPOS_BLOQUEIO.map((t) => (
            <Chip key={t.ms} rotulo={t.rotulo} ativo={bio.tempo === t.ms} onPress={() => void bio.definirTempo(t.ms)} />
          ))}
        </View>
        {bio.ativada ? null : (
          <Texto v="legenda" cor="inkSoft">
            Vale quando a biometria estiver ativa.
          </Texto>
        )}
      </View>
    </GrupoAjustes>
  );
}
