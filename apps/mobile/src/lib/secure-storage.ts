import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Armazenamento da sessão do Supabase no SecureStore (Keychain/Keystore).
 * O SecureStore aceita ~2 KB por valor e a sessão é maior, então o valor é partido em pedaços.
 */
const TAMANHO = 1800;

const chavePedaco = (chave: string, i: number) => `${chave}.${i}`;
const chaveTotal = (chave: string) => `${chave}.n`;

const nativo = {
  async getItem(chave: string): Promise<string | null> {
    const total = Number(await SecureStore.getItemAsync(chaveTotal(chave)));
    if (!total) return null;
    const pedacos: string[] = [];
    for (let i = 0; i < total; i++) {
      const p = await SecureStore.getItemAsync(chavePedaco(chave, i));
      if (p === null) return null;
      pedacos.push(p);
    }
    return pedacos.join('');
  },

  async setItem(chave: string, valor: string): Promise<void> {
    await nativo.removeItem(chave);
    const total = Math.ceil(valor.length / TAMANHO);
    for (let i = 0; i < total; i++) {
      await SecureStore.setItemAsync(chavePedaco(chave, i), valor.slice(i * TAMANHO, (i + 1) * TAMANHO));
    }
    await SecureStore.setItemAsync(chaveTotal(chave), String(total));
  },

  async removeItem(chave: string): Promise<void> {
    const total = Number(await SecureStore.getItemAsync(chaveTotal(chave)));
    for (let i = 0; i < total; i++) await SecureStore.deleteItemAsync(chavePedaco(chave, i));
    await SecureStore.deleteItemAsync(chaveTotal(chave));
  },
};

/** No navegador (Expo web, só para desenvolvimento) não há SecureStore: usa o localStorage. */
const web = {
  getItem: async (chave: string) => globalThis.localStorage?.getItem(chave) ?? null,
  setItem: async (chave: string, valor: string) => globalThis.localStorage?.setItem(chave, valor),
  removeItem: async (chave: string) => globalThis.localStorage?.removeItem(chave),
};

export const secureStorage = Platform.OS === 'web' ? web : nativo;
