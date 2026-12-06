"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Undo2 } from "lucide-react";
import { sameText } from "@/lib/store/lists";
import { Input, Select } from "./Field";
import { useTone } from "./tone";
import { cn } from "@/lib/format";

const OTHER = "__outro__";

interface Props {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  invalid?: boolean;
  placeholder?: string;
  /** Rótulo acessível do campo de texto (ex.: "Nome da nova categoria") */
  writeLabel: string;
  writePlaceholder?: string;
}

/**
 * Select "escolher ou escrever": as opções salvas e, no fim, "Outro…".
 * Em "Outro…" aparece um campo de texto. Quem salva o formulário grava o
 * texto na lista (listsApi.ensure), e ele passa a aparecer no select.
 * Remonte com `key` ao abrir o formulário para reiniciar o modo.
 */
export function CreatableSelect({ id, value, onChange, options, invalid, placeholder = "Escolha…", writeLabel, writePlaceholder }: Props) {
  const tone = useTone();
  const match = options.find((o) => sameText(o, value));
  const [writing, setWriting] = useState(!!value && !match);
  const existing = writing && value.trim() ? options.find((o) => sameText(o, value)) : undefined;

  return (
    <div>
      <Select
        id={id}
        invalid={invalid && !writing}
        value={writing ? OTHER : (match ?? "")}
        onChange={(e) => {
          if (e.target.value === OTHER) {
            setWriting(true);
            onChange("");
          } else {
            setWriting(false);
            onChange(e.target.value);
          }
        }}
      >
        {!match && !writing && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={OTHER}>Outro…</option>
      </Select>
      <AnimatePresence initial={false}>
        {writing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
            <div className="flex items-center gap-2 pt-2">
              <div className="min-w-0 flex-1">
              <Input
                autoFocus
                aria-label={writeLabel}
                placeholder={writePlaceholder ?? "Escreva aqui"}
                value={value}
                invalid={invalid}
                onChange={(e) => onChange(e.target.value)}
              />
              </div>
              <button
                type="button"
                onClick={() => {
                  setWriting(false);
                  onChange(existing ?? options[0] ?? "");
                }}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-ctl px-3 text-[13px] font-medium transition-colors",
                  tone === "light" ? "text-indigo hover:bg-lav-clara" : "text-lav-suave hover:bg-surface-2",
                )}
              >
                <Undo2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Voltar para a lista
              </button>
            </div>
            <p className={cn("t-caption mt-1.5", tone === "light" ? "text-ink-soft" : "text-lav-suave")}>
              {existing ? `“${existing}” já está na lista. Vamos usar essa.` : "Ao salvar, entra na lista para as próximas vezes."}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
