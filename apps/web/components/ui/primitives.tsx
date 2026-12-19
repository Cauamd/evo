"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from "lucide-react";
import { cn, initials } from "@/lib/format";
import { useTone } from "./tone";
import { Button } from "./Button";
import { Modal } from "./Modal";

/* ───────────── Badge ───────────── */
export type BadgeTone = "neutral" | "indigo" | "sucesso" | "aviso" | "erro" | "info" | "lavanda";
const badgeLight: Record<BadgeTone, string> = {
  neutral: "bg-indigo/[0.06] text-ink-soft",
  indigo: "bg-indigo text-lav-clara",
  lavanda: "bg-brand-soft text-indigo",
  sucesso: "bg-sucesso/20 text-sucesso-ink",
  aviso: "bg-aviso/25 text-aviso-ink",
  erro: "bg-erro/15 text-erro-ink",
  info: "bg-info/20 text-info-ink",
};
const badgeDark: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-lav-suave",
  indigo: "bg-indigo text-lav-clara",
  lavanda: "bg-lav-deco/20 text-lav-clara",
  sucesso: "bg-sucesso/15 text-sucesso",
  aviso: "bg-aviso/15 text-aviso",
  erro: "bg-erro/15 text-erro",
  info: "bg-info/15 text-info",
};
export function Badge({ tone = "neutral", children, className, dot }: { tone?: BadgeTone; children: ReactNode; className?: string; dot?: boolean }) {
  const t = useTone();
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-tag px-2 text-[12px] font-medium leading-none", t === "light" ? badgeLight[tone] : badgeDark[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/* ───────────── Etiqueta de seção [02] Estoque ───────────── */
export function SectionTag({ n, children, className }: { n?: string | number; children: ReactNode; className?: string }) {
  const t = useTone();
  return (
    <span
      className={cn(
        "t-tag inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5",
        t === "light" ? "border-indigo/25 text-indigo" : "border-lav-deco/35 text-lav-suave",
        className,
      )}
    >
      {n !== undefined && <span>[{String(n).padStart(2, "0")}]</span>}
      {children}
    </span>
  );
}

/* ───────────── Título em dois tons ───────────── */
export function TwoTone({ first, second, as: As = "h1", className, size = "t-h2" }: { first: ReactNode; second?: ReactNode; as?: "h1" | "h2" | "h3"; className?: string; size?: string }) {
  const t = useTone();
  return (
    <As className={cn(size, "!font-normal", className)}>
      <span className={t === "light" ? "text-ink" : "text-lav-clara"}>{first}</span>
      {second && (
        <>
          {" "}
          <span className={t === "light" ? "text-indigo/60" : "text-lav-suave/55"}>{second}</span>
        </>
      )}
    </As>
  );
}

export function PageHeader({ tag, first, second, actions, className }: { tag?: ReactNode; first: ReactNode; second?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="min-w-0">
        {tag && <div className="mb-3">{tag}</div>}
        <TwoTone first={first} second={second} className="max-w-[760px] [text-wrap:balance]" />
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ───────────── Card ───────────── */
export function Card({ children, className, as: As = "section", interactive, ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article"; interactive?: boolean } & React.HTMLAttributes<HTMLElement>) {
  return (
    <As
      className={cn(
        "rounded-card border border-[var(--line-light)] bg-white shadow-[var(--shadow-soft-sm)]",
        interactive && "transition-[border-color,box-shadow,transform] duration-200 hover:border-[var(--line-light-hover)] hover:shadow-[var(--shadow-soft-md)]",
        className,
      )}
      {...rest}
    >
      {children}
    </As>
  );
}

export function CardHeader({ icon, title, subtitle, actions, className }: { icon?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">{icon}</span>}
        <div className="min-w-0">
          <h2 className="t-h5 text-ink">{title}</h2>
          {subtitle && <p className="t-caption mt-0.5 text-ink-soft">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ───────────── Skeleton ───────────── */
export function Skeleton({ className }: { className?: string }) {
  const t = useTone();
  return <div aria-hidden className={cn("rounded-ctl", t === "light" ? "skeleton" : "skeleton-dark", className)} />;
}

export function PageSkeleton({ variant = "list" }: { variant?: "list" | "dashboard" | "grid" }) {
  return (
    <div role="status" aria-label="Carregando" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-10 w-[min(420px,80%)]" />
      </div>
      {variant === "dashboard" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[156px] rounded-card" />)}
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Skeleton className="h-[340px] rounded-card xl:col-span-2" />
            <Skeleton className="h-[340px] rounded-card" />
          </div>
        </>
      ) : variant === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[220px] rounded-card" />)}
        </div>
      ) : (
        <div className="space-y-2 rounded-card bg-white p-5">
          <Skeleton className="mb-4 h-11 w-full max-w-sm" />
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      )}
      <span className="sr-only">Carregando…</span>
    </div>
  );
}

/** Simula a busca de dados (300–500ms) para mostrar skeleton sem tela em branco */
export function useSimulatedLoading(ms = 380) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return loading;
}

/* ───────────── Estado vazio ───────────── */
export function EmptyState({ illustration = "box", title, description, action, className }: { illustration?: "box" | "people" | "chart" | "search" | "truck" | "receipt"; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <EmptyIllustration kind={illustration} />
      <h3 className="t-h5 mt-5 text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[15px] leading-6 text-ink-soft">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function EmptyIllustration({ kind }: { kind: string }) {
  const stroke = "#363B6C";
  const common = { fill: "none", stroke, strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width="120" height="96" viewBox="0 0 120 96" aria-hidden>
      <ellipse cx="60" cy="86" rx="38" ry="5" fill="#363B6C" opacity="0.06" />
      {kind === "box" && (
        <g {...common}>
          <path d="M60 20 92 36v32L60 84 28 68V36z" />
          <path d="M28 36l32 16 32-16M60 52v32" />
          <path d="M44 28l32 16" stroke="#A8A3E3" />
        </g>
      )}
      {kind === "people" && (
        <g {...common}>
          <circle cx="48" cy="38" r="12" />
          <path d="M26 78c2-14 11-22 22-22s20 8 22 22" />
          <circle cx="80" cy="42" r="9" stroke="#A8A3E3" />
          <path d="M72 60c10-2 20 6 22 18" stroke="#A8A3E3" />
        </g>
      )}
      {kind === "chart" && (
        <g {...common}>
          <path d="M24 78h72" />
          <rect x="32" y="52" width="12" height="26" rx="3" />
          <rect x="54" y="36" width="12" height="42" rx="3" stroke="#A8A3E3" />
          <rect x="76" y="22" width="12" height="56" rx="3" />
        </g>
      )}
      {kind === "search" && (
        <g {...common}>
          <circle cx="54" cy="44" r="20" />
          <path d="M69 59l17 17" />
          <path d="M46 44h16" stroke="#A8A3E3" />
        </g>
      )}
      {kind === "truck" && (
        <g {...common}>
          <path d="M18 30h50v38H18zM68 44h18l12 12v12H68" />
          <circle cx="36" cy="72" r="7" />
          <circle cx="84" cy="72" r="7" stroke="#A8A3E3" />
        </g>
      )}
      {kind === "receipt" && (
        <g {...common}>
          <path d="M36 14h48v66l-8-5-8 5-8-5-8 5-8-5-8 5z" />
          <path d="M46 32h28M46 44h28" />
          <path d="M46 56h16" stroke="#A8A3E3" />
        </g>
      )}
    </svg>
  );
}

/* ───────────── Count-up ───────────── */
export function CountUp({ value, format = (v) => String(Math.round(v)), className, duration = 1.1 }: { value: number; format?: (v: number) => string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const from = useRef(0);
  const fmt = useRef(format);
  // Já mostrou algum valor final: o plano B abaixo não volta a mexer no texto.
  const mostrou = useRef(false);
  useEffect(() => {
    fmt.current = format;
  });
  // Plano B: se o número nunca entrar na tela (aba em segundo plano, por exemplo), mostra o valor final mesmo assim.
  useEffect(() => {
    const node = ref.current;
    if (!node || inView) return;
    const t = window.setTimeout(() => {
      if (!mostrou.current) {
        mostrou.current = true;
        from.current = value;
        node.textContent = fmt.current(value);
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, [inView, value]);
  useEffect(() => {
    if (!inView || !ref.current) return;
    const node = ref.current;
    const final = () => {
      mostrou.current = true;
      node.textContent = fmt.current(value);
    };
    // Sem animação quando a pessoa pediu menos movimento ou a aba está escondida (o navegador pausa a animação e o número ficaria no meio).
    if (reduce || document.visibilityState === "hidden") {
      from.current = value;
      final();
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (node.textContent = fmt.current(v)),
      onComplete: final,
    });
    from.current = value;
    // Se o navegador pausar a animação no meio (troca de aba), o valor final aparece mesmo assim.
    const t = window.setTimeout(() => {
      controls.stop();
      final();
    }, duration * 1000 + 150);
    return () => {
      window.clearTimeout(t);
      controls.stop();
    };
  }, [inView, value, reduce, duration]);
  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {format(reduce ? value : 0)}
    </span>
  );
}

/* ───────────── Avatar de iniciais ───────────── */
const AVATAR_BG = ["#363B6C", "#5F63F2", "#A8A3E3", "#2B3062", "#8FA8FF"];
export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  const n = name.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const bg = AVATAR_BG[n % AVATAR_BG.length];
  const light = bg === "#A8A3E3" || bg === "#8FA8FF";
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", className)}
      style={{ width: size, height: size, background: bg, color: light ? "#0A0B1E" : "#EAEDFE", fontSize: size * 0.36 }}
    >
      {initials(name)}
    </span>
  );
}

/* ───────────── Barra de progresso animada ───────────── */
export function ProgressBar({ value, max = 100, className, color = "var(--brand)", track }: { value: number; max?: number; className?: string; color?: string; track?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const pctValue = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div ref={ref} className={cn("h-1.5 w-full overflow-hidden rounded-full", track ?? "bg-indigo/[0.08]", className)} role="progressbar" aria-valuenow={Math.round(pctValue)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: inView ? `${pctValue}%` : 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

/* ───────────── Aviso / dica contextual ───────────── */
const alertStyles = {
  info: { icon: Info, cls: "border-info/40 bg-[#F0F3FF] text-ink", ic: "text-info-ink" },
  aviso: { icon: AlertTriangle, cls: "border-aviso/60 bg-[#FFF8E5] text-ink", ic: "text-aviso-ink" },
  erro: { icon: XCircle, cls: "border-erro/40 bg-[#FFF1F3] text-ink", ic: "text-erro-ink" },
  sucesso: { icon: CheckCircle2, cls: "border-sucesso/50 bg-[#ECFBF4] text-ink", ic: "text-sucesso-ink" },
};
export function Callout({ tone = "info", title, children, action, onDismiss, className }: { tone?: keyof typeof alertStyles; title?: ReactNode; children?: ReactNode; action?: ReactNode; onDismiss?: () => void; className?: string }) {
  const s = alertStyles[tone];
  const Icon = s.icon;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginTop: 0 }}
      role={tone === "erro" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-[14px] border px-4 py-3", s.cls, className)}
    >
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", s.ic)} strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 flex-1 text-[14px] leading-[22px]">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-ink-soft">{children}</div>}
        {action && <div className="mt-2 flex flex-wrap gap-2">{action}</div>}
      </div>
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dispensar aviso" className="-m-1 rounded-[8px] p-1 text-ink-soft transition-colors hover:bg-indigo/[0.07] hover:text-ink">
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      )}
    </motion.div>
  );
}

/* ───────────── Confirmação destrutiva ───────────── */
export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Excluir", impact }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; description?: ReactNode; confirmLabel?: string; impact?: ReactNode }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} data-autofocus>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {impact && (
        <div className="flex items-start gap-3 rounded-[14px] border border-erro/35 bg-erro/[0.07] px-4 py-3 text-[14px] leading-[22px] text-ink">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-erro-ink" strokeWidth={1.75} aria-hidden />
          <div>{impact}</div>
        </div>
      )}
    </Modal>
  );
}

/* ───────────── Abas com indicador deslizante ───────────── */
export function Tabs<T extends string>({ value, onChange, items, id, className, tone: toneProp }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[]; id: string; className?: string; tone?: "light" | "dark" }) {
  const ctx = useTone();
  const tone = toneProp ?? ctx;
  return (
    <div role="tablist" className={cn("inline-flex rounded-full p-1", tone === "light" ? "bg-indigo/[0.07]" : "border border-[var(--line)] bg-surface-1", className)}>
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn(
              "relative h-9 rounded-full px-4 text-[14px] font-medium transition-colors",
              active ? (tone === "light" ? "text-brand-solid-contrast" : "text-ink") : tone === "light" ? "text-ink-soft hover:text-ink" : "text-lav-suave hover:text-lav-clara",
            )}
          >
            {active && (
              <motion.span
                layoutId={`tab-${id}`}
                className={cn("absolute inset-0 rounded-full", tone === "light" ? "bg-brand-solid" : "bg-lav-clara")}
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────── Stagger (entrada em cascata) ───────────── */
export const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
};
export const staggerItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] as const } },
};
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={staggerParent} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}
export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={staggerItem} className={className}>
      {children}
    </motion.div>
  );
}
