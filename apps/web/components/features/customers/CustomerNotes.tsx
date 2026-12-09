"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@evo/core";
import { useAddCustomerNote, useCustomerNotes, useDeleteCustomerNote } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Card, CardHeader } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

/** Anotações de atendimento: registro com data, sem edição. */
export function CustomerNotes({ customerId, canWrite }: { customerId: string; canWrite: boolean }) {
  const { data: notes = [], isLoading, isError } = useCustomerNotes(customerId);
  const add = useAddCustomerNote();
  const del = useDeleteCustomerNote();
  const [text, setText] = useState("");

  const submit = async () => {
    const body = text.trim();
    if (!body) return;
    try {
      await add.mutateAsync({ customerId, body });
      setText("");
      toast.success("Anotação salva");
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <Card className="p-5">
      <CardHeader title="Anotações de atendimento" subtitle="O que combinou e o que o cliente pediu" />
      {canWrite && (
        <div className="mt-4 space-y-2">
          <Textarea aria-label="Nova anotação" rows={3} maxLength={1000} placeholder="Ex.: prefere falar à tarde, pediu desconto na próxima" value={text} onChange={(e) => setText(e.target.value)} />
          <Button variant="secondary" size="sm" loading={add.isPending} disabled={!text.trim()} onClick={() => void submit()}>
            Salvar anotação
          </Button>
        </div>
      )}
      {isLoading ? null : isError ? (
        <p className="mt-4 text-[14px] text-erro-ink">Não deu para carregar as anotações.</p>
      ) : notes.length === 0 ? (
        <p className="mt-4 text-[14px] text-ink-soft">Nenhuma anotação ainda.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--line-light)]">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="whitespace-pre-wrap break-words text-[15px] text-ink">{n.body}</p>
                <p className="t-caption mt-1 text-ink-soft">{formatDate(n.createdAt)}</p>
              </div>
              {canWrite && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Apagar anotação"
                  onClick={() => del.mutate({ id: n.id, customerId }, { onError: (e) => toast.error(errorText(e)) })}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
