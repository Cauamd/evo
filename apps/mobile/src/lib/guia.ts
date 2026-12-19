import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore, type ComponentRef } from 'react';
import type { View } from 'react-native';

type Elemento = ComponentRef<typeof View>;

/** O que a pessoa já viu ou escondeu, só neste aparelho: tour de boas-vindas e lista de primeiros passos. */
interface Guia {
  tourAberto: boolean;
  tourFeito: boolean;
  passosEscondidos: boolean;
  passosRecolhidos: boolean;
}

const CHAVE = 'evo:guia';
let estado: Guia & { pronto: boolean } = { pronto: false, tourAberto: false, tourFeito: false, passosEscondidos: false, passosRecolhidos: false };
const ouvintes = new Set<() => void>();
const avisarTodos = () => ouvintes.forEach((f) => f());

let lendo = false;
function ler() {
  if (lendo) return;
  lendo = true;
  void AsyncStorage.getItem(CHAVE)
    .then((t) => (t ? (JSON.parse(t) as Partial<Guia>) : {}))
    .catch(() => ({}))
    .then((salvo) => {
      estado = { ...estado, ...salvo, tourAberto: estado.tourAberto, pronto: true };
      avisarTodos();
    });
}

export function mudarGuia(p: Partial<Guia>) {
  estado = { ...estado, ...p };
  avisarTodos();
  const { tourFeito, passosEscondidos, passosRecolhidos } = estado;
  void AsyncStorage.setItem(CHAVE, JSON.stringify({ tourFeito, passosEscondidos, passosRecolhidos })).catch(() => undefined);
}

export function useGuia() {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      ler();
      return () => ouvintes.delete(f);
    },
    () => estado,
    () => estado,
  );
}

/** Pedaços da tela que o tour destaca. Cada tela registra o seu com `ref={alvoDoTour('kpis')}`. */
export type AlvoTour = 'kpis' | 'criar' | 'busca' | 'passos';
const alvos = new Map<AlvoTour, Elemento>();
export const alvoDoTour = (nome: AlvoTour) => (v: Elemento | null) => {
  // sem limpar no desmonte: a tela de baixo pode remontar antes de a de cima sair
  if (v) alvos.set(nome, v);
};

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function medirAlvo(nome: AlvoTour): Promise<Area | null> {
  return new Promise((ok) => {
    const v = alvos.get(nome);
    if (!v) return ok(null);
    v.measureInWindow((x, y, w, h) => ok(w > 0 && h > 0 ? { x, y, w, h } : null));
  });
}
