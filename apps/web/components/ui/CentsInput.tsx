"use client";

import { forwardRef } from "react";
import { MoneyInput } from "./MoneyInput";
import { toCents } from "@/lib/format";

/** Campo de valor que lê e devolve centavos (o MoneyInput trabalha em reais). */
export const CentsInput = forwardRef<
  HTMLInputElement,
  {
    value: number;
    onChange: (cents: number) => void;
    id?: string;
    invalid?: boolean;
    disabled?: boolean;
    className?: string;
    "aria-label"?: string;
    placeholder?: string;
    /** Mostra "0,00" em vez de campo vazio quando o valor é zero (ex.: saldo inicial). */
    showZero?: boolean;
  }
>(function CentsInput({ value, onChange, ...rest }, ref) {
  return <MoneyInput ref={ref} value={value / 100} onChange={(v) => onChange(toCents(v))} {...rest} />;
});
