import type { ChargeStatus } from '@evo/core';

import type { TomSelo } from '@/ui/evo';

export const TOM_COBRANCA: Record<ChargeStatus, TomSelo> = { pending: 'aviso', overdue: 'erro', paid: 'sucesso', canceled: 'neutro', refunded: 'neutro' };
