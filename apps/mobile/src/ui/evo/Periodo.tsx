import { addDays, formatDate, isoDay, isoFromBR, mascararData, monthStart } from '@evo/core';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso } from './Aviso';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Chips } from './Chip';
import { Sheet } from './Sheet';

export type PeriodoId = 'hoje' | '7' | 'mes' | '3m' | 'ano' | 'custom';
/** Período escolhido, com as duas pontas em 'aaaa-mm-dd' (a última entra na conta). */
export interface Periodo {
  id: PeriodoId;
  de: string;
  ate: string;
}

const ROTULO: Record<PeriodoId, string> = { hoje: 'Hoje', '7': '7 dias', mes: 'Este mês', '3m': '3 meses', ano: 'Este ano', custom: 'Personalizado' };

export function periodoDe(id: Exclude<PeriodoId, 'custom'>): Periodo {
  const hoje = isoDay();
  const mes = monthStart(hoje);
  const voltarMes = (d: string) => monthStart(addDays(d, -1));
  const de = { hoje, '7': addDays(hoje, -6), mes, '3m': voltarMes(voltarMes(mes)), ano: `${hoje.slice(0, 4)}-01-01` }[id];
  return { id, de, ate: hoje };
}

const curta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

/** Filtros de período com a folha do "Personalizado". */
export function PeriodoChips({ valor, onChange, opcoes = ['mes', '3m', 'ano'] }: { valor: Periodo; onChange: (p: Periodo) => void; opcoes?: Exclude<PeriodoId, 'custom'>[] }) {
  const [aberta, setAberta] = useState(false);
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [erro, setErro] = useState('');
  const aplicar = () => {
    const a = isoFromBR(de);
    const b = isoFromBR(ate);
    if (!a || !b) return setErro('Use as datas como 25/12/2026.');
    if (b < a) return setErro('A data final vem antes da inicial.');
    onChange({ id: 'custom', de: a, ate: b });
    setAberta(false);
  };
  return (
    <>
      <Chips
        rotulo="Período"
        valor={valor.id}
        onChange={(id) => {
          if (id !== 'custom') return onChange(periodoDe(id));
          setDe(formatDate(valor.de));
          setAte(formatDate(valor.ate));
          setErro('');
          setAberta(true);
        }}
        opcoes={[...opcoes.map((id) => ({ id: id as PeriodoId, rotulo: ROTULO[id] })), { id: 'custom', rotulo: valor.id === 'custom' ? `${curta(valor.de)} a ${curta(valor.ate)}` : ROTULO.custom }]}
      />
      <Sheet aberta={aberta} aoFechar={() => setAberta(false)} titulo="Período personalizado" rodape={<Botao titulo="Aplicar" variante="secundario" tamanho="lg" cheio onPress={aplicar} />}>
        <View className="gap-3">
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Campo rotulo="De" mono keyboardType="number-pad" placeholder="01/12/2026" value={de} onChangeText={(t) => setDe(mascararData(t))} />
            </View>
            <View className="flex-1">
              <Campo rotulo="Até" mono keyboardType="number-pad" placeholder="25/12/2026" value={ate} onChangeText={(t) => setAte(mascararData(t))} />
            </View>
          </View>
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
        </View>
      </Sheet>
    </>
  );
}
