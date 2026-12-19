import { SUPPORT_ATTACHMENT_TYPES, SUPPORT_LIMITS, ticketProblem } from '@evo/core';
import { useOpenTicket, type AttachmentInput } from '@evo/data';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { Paperclip } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { voltar } from '@/lib/voltar';
import { Page } from '@/ui/casca/Page';
import { Botao, Campo, Texto, avisar } from '@/ui/evo';

/** Abrir chamado no app (F4 T12). */
export default function NovoChamado() {
  const router = useRouter();
  const abrir = useOpenTicket();
  const [assunto, setAssunto] = useState('');
  const [descricao, setDescricao] = useState('');
  const [anexo, setAnexo] = useState<AttachmentInput | null>(null);
  const [erros, setErros] = useState<{ subject?: string; description?: string; file?: string }>({});

  async function escolher() {
    const r = await DocumentPicker.getDocumentAsync({
      type: [...SUPPORT_ATTACHMENT_TYPES],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (r.canceled) return;
    const a = r.assets[0];
    if (!a) return;
    if ((a.size ?? 0) > SUPPORT_LIMITS.attachmentBytes) {
      setErros((e) => ({ ...e, file: 'Use imagem, PDF ou texto de até 5 MB.' }));
      return;
    }
    const body = await (await fetch(a.uri)).arrayBuffer();
    setErros((e) => ({ ...e, file: undefined }));
    setAnexo({ name: a.name, type: a.mimeType ?? 'application/octet-stream', body });
  }

  return (
    <Page titulo="Abrir chamado" voltar>
      <View className="gap-4">
        <Campo
          rotulo="Assunto"
          value={assunto}
          onChangeText={setAssunto}
          maxLength={SUPPORT_LIMITS.subject[1]}
          erro={erros.subject}
        />
        <Campo
          rotulo="O que aconteceu?"
          value={descricao}
          onChangeText={setDescricao}
          maxLength={SUPPORT_LIMITS.description[1]}
          multiline
          erro={erros.description}
        />
        <View className="gap-1.5">
          <Botao
            titulo={anexo ? anexo.name : 'Anexar print ou PDF (opcional)'}
            icone={Paperclip}
            variante="secundario"
            onPress={() => void escolher()}
          />
          {erros.file ? (
            <Texto v="legenda" cor="erroInk">
              {erros.file}
            </Texto>
          ) : null}
        </View>
        <Botao
          titulo="Enviar"
          carregando={abrir.isPending}
          onPress={() => {
            const p = ticketProblem(assunto, descricao);
            if (p.subject || p.description) return setErros(p);
            abrir.mutate(
              { subject: assunto, description: descricao, attachment: anexo },
              {
                onSuccess: () => (avisar('Chamado aberto', { detalhe: 'A resposta aparece aqui e no sino.' }), voltar(router, rota('/suporte'))),
                onError: (e) => avisar('Não deu certo', { detalhe: e.message, tom: 'erro' }),
              },
            );
          }}
        />
      </View>
    </Page>
  );
}
