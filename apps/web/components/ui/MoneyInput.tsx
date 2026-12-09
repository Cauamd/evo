"use client";

import { forwardRef, useEffect, useState } from "react";
import { Input } from "./Field";
import { parseMoney } from "@/lib/format";

const fmt = (n: number) => (n ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");

/** Campo de valor em reais: aceita "12,5" ou "12.50" e formata ao sair do campo */
export const MoneyInput = forwardRef<HTMLInputElement, { value: number; onChange: (v: number) => void; id?: string; invalid?: boolean; disabled?: boolean; className?: string; "aria-label"?: string; placeholder?: string }>(
  function MoneyInput({ value, onChange, id, invalid, disabled, className, placeholder = "0,00", ...aria }, ref) {
    const [text, setText] = useState(fmt(value));
    const [focused, setFocused] = useState(false);
    useEffect(() => {
      if (!focused) setText(fmt(value));
    }, [value, focused]);
    return (
      <Input
        ref={ref}
        id={id}
        inputMode="decimal"
        invalid={invalid}
        disabled={disabled}
        aria-label={aria["aria-label"]}
        placeholder={placeholder}
        leading={<span className="t-data text-[13px]">R$</span>}
        className={`t-data ${className ?? ""}`}
        value={text}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d,.]/g, "");
          setText(t);
          onChange(parseMoney(t));
        }}
        onBlur={() => {
          setFocused(false);
          setText(fmt(parseMoney(text)));
        }}
      />
    );
  },
);
