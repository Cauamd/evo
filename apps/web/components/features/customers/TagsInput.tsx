"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { TAG_SUGGESTIONS, normalizeTags } from "@evo/core";
import { Input } from "@/components/ui/Field";

/** Tags do cliente: digite e aperte Enter (ou vírgula). Até 10 tags de 30 letras. */
export function TagsInput({ id, value, onChange }: { id: string; value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const novas = normalizeTags([...value, ...raw.split(",")]).map((t) => t.slice(0, 30));
    onChange(novas.slice(0, 10));
    setText("");
  };
  const sugestoes = TAG_SUGGESTIONS.filter((t) => !value.includes(t)).slice(0, 4);

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags do cliente">
          {value.map((t) => (
            <li key={t} className="inline-flex items-center gap-1 rounded-full bg-lav-clara px-2.5 py-1 text-[13px] text-indigo">
              {t}
              <button type="button" aria-label={`Tirar a tag ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="rounded-full p-0.5 hover:bg-indigo/10">
                <X className="h-3 w-3" strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        value={text}
        placeholder={value.length >= 10 ? "Máximo de 10 tags" : "Ex.: atacado"}
        disabled={value.length >= 10}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (text.trim()) add(text);
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => text.trim() && add(text)}
      />
      {sugestoes.length > 0 && value.length < 10 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Sugestões de tag">
          {sugestoes.map((t) => (
            <button key={t} type="button" onClick={() => add(t)} className="rounded-full border border-[var(--line-light)] px-2.5 py-1 text-[13px] text-ink-soft hover:border-[var(--line-light-hover)] hover:text-ink">
              + {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
