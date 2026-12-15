"use client";

import { cn } from "@/lib/format";

/**
 * Interruptor padrão do sistema (role="switch").
 * Desligado: trilho cinza (--switch-off), bolinha à esquerda.
 * Ligado: trilho na cor da marca (--brand, acompanha a Personalização), bolinha à direita.
 * Visual 44×24 (padding 2px, bolinha 20px, desloca 20px); área de toque de 44px de altura
 * pelo padding do <label> em volta, sem aumentar o desenho.
 */
export function Switch({
  id,
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-h-11 items-center gap-3", className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 flex-none items-center rounded-full border-0 p-0.5 transition-colors duration-200 motion-reduce:transition-none",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-brand" : "bg-[var(--switch-off)]",
          !disabled && "cursor-pointer",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 motion-reduce:transition-none",
            checked ? "translate-x-5" : "translate-x-0",
          )}
        />
      </button>
      {(label || description) && (
        <label htmlFor={id} className={cn("min-w-0 select-none py-2.5", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
          {label && <span className="block text-[14px] leading-5 text-ink">{label}</span>}
          {description && (
            <span id={`${id}-desc`} className="block text-[13px] leading-5 text-ink-soft">
              {description}
            </span>
          )}
        </label>
      )}
    </span>
  );
}
