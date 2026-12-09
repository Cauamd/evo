import type { Cents, ReceiveMethod } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';

/** Um fiado que ainda não foi quitado (a receber). */
export interface Receivable {
  salePaymentId: string;
  saleId: string;
  saleNumber: number;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  soldAt: string;
  amountCents: Cents;
  receivedCents: Cents;
  remainingCents: Cents;
  dueDate: string;
}

export function useReceivables(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['receivables', companyId],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<Receivable[]> => {
      const { data, error } = await client.rpc('receivables', { p_company: companyId! });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        salePaymentId: r.sale_payment_id,
        saleId: r.sale_id,
        saleNumber: Number(r.sale_number),
        customerId: r.customer_id,
        customerName: r.customer_name,
        customerPhone: r.customer_phone,
        soldAt: r.sold_at,
        amountCents: Number(r.amount_cents),
        receivedCents: Number(r.received_cents),
        remainingCents: Number(r.amount_cents) - Number(r.received_cents),
        dueDate: r.due_date,
      }));
    },
  });
}

/** Registra um recebimento (parcial ou total). Devolve o que ainda falta (0 = quitado). */
export function useReceivePayment() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({
      salePaymentId,
      amountCents,
      method,
    }: {
      salePaymentId: string;
      amountCents: Cents;
      method: ReceiveMethod;
    }): Promise<Cents> => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const { data, error } = await client.rpc('receive_payment', {
        p_sale_payment: salePaymentId,
        p_amount_cents: amountCents,
        p_method: method,
      });
      if (error) fail(error);
      return Number(data);
    },
    onSuccess: () =>
      Promise.all(
        ['receivables', 'sales', 'sale', 'customer-stats', 'reports', 'summary'].map((k) =>
          queryClient.invalidateQueries({ queryKey: [k, companyId] }),
        ),
      ),
  });
}
