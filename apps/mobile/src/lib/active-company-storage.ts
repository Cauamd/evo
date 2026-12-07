import type { ActiveCompanyStorage } from '@evo/data';

import { secureStorage } from './secure-storage';

const CHAVE = 'evo.empresa';

/** Lembra a empresa escolhida no aparelho (o id não é segredo, mas já temos o armazenamento pronto). */
export const activeCompanyStorage: ActiveCompanyStorage = {
  get: () => secureStorage.getItem(CHAVE),
  set: async (id) => {
    if (id) await secureStorage.setItem(CHAVE, id);
    else await secureStorage.removeItem(CHAVE);
  },
};
