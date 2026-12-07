import Image from "next/image";
import { cn } from "@/lib/format";

/*
 * Logo Evo: arquivo original recortado do brand book (02 Logo).
 * Nunca redesenhar, distorcer, girar ou trocar cores. Só escalar.
 * Área de proteção: 1/3 da altura do cubo em volta (padding aplicado aqui).
 */
const RATIO = 281 / 295; // largura/altura do recorte compacto

export function Cube({ size = 32, variant = "color", className, priority }: { size?: number; variant?: "color" | "mono-dark"; className?: string; priority?: boolean }) {
  const h = Math.max(24, size);
  const src = variant === "color" ? "/brand/evo-cubo-compacto.png" : "/brand/evo-cubo-mono-escuro.png";
  const ratio = variant === "color" ? RATIO : 166 / 175;
  return (
    <Image
      src={src}
      alt="Evo"
      width={Math.round(h * ratio)}
      height={h}
      priority={priority}
      className={cn("select-none", className)}
      draggable={false}
    />
  );
}

/** Horizontal: cubo + "Evo" em Evo Sans Bold, tracking −4%. Mínimo 96px de largura. */
export function LogoHorizontal({ height = 30, variant = "color", className }: { height?: number; variant?: "color" | "mono-dark"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center", className)} style={{ gap: height * 0.3, minWidth: 96 }}>
      <Cube size={height} variant={variant} priority />
      <span
        className={cn("font-bold", variant === "color" ? "text-white" : "text-ink")}
        style={{ fontSize: height * 0.82, lineHeight: 1, letterSpacing: "-0.04em" }}
      >
        Evo
      </span>
    </span>
  );
}
