"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimationControls, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { Cube } from "@/components/brand/Logo";
import { useFluid } from "@/components/brand/FluidField";

/* Títulos em dois tons: ficam no card (persistente) e trocam com máscara */
const TITLES: Record<string, [string, string]> = {
  "/login": ["Bem-vindo de volta.", "Entre para ver suas vendas."],
  "/cadastro": ["Crie sua conta.", "Comece a organizar seu negócio."],
  "/nova-senha": ["Crie uma senha nova.", "Só mais um passo para voltar."],
  "/empresa": ["Sua empresa.", "Crie a sua ou entre numa que te convidou."],
};

const PHRASES = ["Controle de caixa sem planilha", "Veja o que está acabando antes de faltar", "Cada cliente com seu histórico"];

const EASE = [0.16, 1, 0.3, 1] as const;

interface ShellApi {
  /** Troca login ↔ cadastro com ondulação, pulso do fundo e transformação do card */
  go: (href: string, e?: React.MouseEvent) => void;
  /** Depois de entrar ou criar a conta: o card dissolve e vai para o painel */
  finish: (href: string) => void;
}
const ShellContext = createContext<ShellApi>({ go: () => {}, finish: () => {} });
export const useAuthShell = () => useContext(ShellContext);

/* Cascata de campos usada pelas páginas (stagger 50ms) */
export const fieldStagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.08 } },
};
export const fieldItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } },
};

interface Ripple {
  id: number;
  x: number;
  y: number;
}

/** Anel de vidro que nasce no ponto do clique, expande e some */
function RippleLayer({ ripples, onDone }: { ripples: Ripple[]; onDone: (id: number) => void }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            initial={{ scale: 0, opacity: 0.75 }}
            animate={{ scale: 1, opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            onAnimationComplete={() => onDone(r.id)}
            className="absolute rounded-full border border-[rgba(234,237,254,0.55)]"
            style={{
              left: r.x - 420,
              top: r.y - 420,
              width: 840,
              height: 840,
              backdropFilter: "blur(6px) saturate(1.4)",
              WebkitBackdropFilter: "blur(6px) saturate(1.4)",
              background: "radial-gradient(circle, rgba(234,237,254,0.02) 55%, rgba(234,237,254,0.14) 70%, transparent 72%)",
              boxShadow: "inset 0 0 40px rgba(168,163,227,0.25)",
            }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Filtro SVG da refração líquida; o "scale" oscila devagar (±3) */
function LiquidFilter({ animated }: { animated: boolean }) {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter id="liquid" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="14" xChannelSelector="R" yChannelSelector="G">
          {animated && <animate attributeName="scale" values="11;17;11" dur="7s" repeatCount="indefinite" />}
        </feDisplacementMap>
      </filter>
    </svg>
  );
}

function Phrases() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % PHRASES.length), 3600);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mt-7 flex h-7 items-center justify-center" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.p
          key={i}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="text-center text-[15px] text-lav-suave"
        >
          {PHRASES[i]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

/** Título em dois tons com troca por máscara (de baixo para cima) */
function MaskTitle({ path }: { path: string }) {
  const [first, second] = TITLES[path] ?? TITLES["/login"];
  return (
    <h1 className="mb-7 overflow-hidden text-[28px] font-medium leading-[34px] tracking-[-0.02em] sm:text-[30px] sm:leading-[36px]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={path} className="block [text-wrap:balance]" initial={{ y: "105%" }} animate={{ y: 0 }} exit={{ y: "-105%" }} transition={{ duration: 0.32, ease: EASE }}>
          <span className="text-lav-clara">{first}</span> <span className="text-lav-suave/80">{second}</span>
        </motion.span>
      </AnimatePresence>
    </h1>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const fluid = useFluid();
  const [phase, setPhase] = useState<"idle" | "leaving" | "done">("idle");
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [liquid, setLiquid] = useState(false);
  const [canTilt, setCanTilt] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  const card = useAnimationControls();
  const cube = useAnimationControls();
  const prevPath = useRef(pathname);
  const pendingRipple = useRef(false);

  // inclinação 3D (máx. 4°) seguindo o mouse
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 150, damping: 18 });
  const rotateY = useSpring(ry, { stiffness: 150, damping: 18 });

  useEffect(() => {
    // refração só onde backdrop-filter aceita url() de verdade (Chromium)
    const chromium = /Chrome\//.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent);
    setLiquid(chromium && CSS.supports("backdrop-filter", "url(#liquid) blur(2px)"));
    setCanTilt(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  }, []);

  // altura do card acompanha o conteúdo (o card se transforma em vez de remontar)
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    setHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  const addRipple = useCallback((x: number, y: number) => {
    setRipples((r) => [...r, { id: performance.now(), x, y }]);
  }, []);

  // qualquer troca de rota (clique ou botão voltar) faz o fundo reagir e o card "pingar"
  useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    setPhase("idle");
    if (reduce) return;
    if (!pendingRipple.current) {
      const r = cardRef.current?.getBoundingClientRect();
      if (r) addRipple(r.left + r.width / 2, r.top + r.height / 2);
      fluid.pulse();
      fluid.setSpeed(3);
    }
    pendingRipple.current = false;
    card.start({ scaleX: [1.02, 1], transition: { type: "spring", stiffness: 220, damping: 22 } });
    cube.start({
      filter: [
        "drop-shadow(0 0 24px rgba(105,109,255,.55)) drop-shadow(0 0 64px rgba(105,109,255,.35))",
        "drop-shadow(0 0 32px rgba(105,109,255,.85)) drop-shadow(0 0 90px rgba(105,109,255,.55))",
        "drop-shadow(0 0 24px rgba(105,109,255,.55)) drop-shadow(0 0 64px rgba(105,109,255,.35))",
      ],
      transition: { duration: 0.9, ease: "easeInOut" },
    });
  }, [pathname, reduce, fluid, card, cube, addRipple]);

  const go = useCallback(
    (href: string, e?: React.MouseEvent) => {
      if (href === pathname || phase !== "idle") return;
      if (reduce) {
        router.push(href);
        return;
      }
      const x = e?.clientX || window.innerWidth / 2;
      const y = e?.clientY || window.innerHeight / 2;
      addRipple(x, y);
      fluid.pulse();
      fluid.setSpeed(3);
      pendingRipple.current = true;
      setPhase("leaving");
      // o conteúdo sai (blur + deslocamento) antes da rota trocar
      setTimeout(() => router.push(href), 200);
    },
    [pathname, phase, reduce, router, fluid, addRipple],
  );

  const finish = useCallback(
    (href: string) => {
      if (reduce) {
        router.replace(href);
        return;
      }
      fluid.pulse();
      fluid.setSpeed(2.5);
      setPhase("done");
      setTimeout(() => router.replace(href), 560);
    },
    [reduce, router, fluid],
  );

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    if (!reduce && canTilt && e.pointerType === "mouse") {
      ry.set((px - 0.5) * 8);
      rx.set(-(py - 0.5) * 8);
    }
  };
  const onPointerLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  const contentAnim =
    phase === "leaving" ? { opacity: 0, y: -10, filter: "blur(6px)" } : { opacity: 1, y: 0, filter: "blur(0px)" };

  return (
    <ShellContext.Provider value={{ go, finish }}>
      <LiquidFilter animated={!reduce} />
      <RippleLayer ripples={ripples} onDone={(id) => setRipples((r) => r.filter((x) => x.id !== id))} />
      <div className="relative z-10 grid min-h-dvh place-items-center px-4 py-10" style={{ perspective: 1200 }}>
        <div className="w-[min(92vw,440px)]">
          <motion.div
            animate={phase === "done" ? { scale: 1.08, opacity: 0, filter: "blur(12px)" } : { scale: 1, opacity: 1, filter: "blur(0px)" }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            transition={phase === "done" ? { duration: 0.5, ease: [0.4, 0, 0.2, 1] } : { duration: reduce ? 0.15 : 0.5, ease: EASE }}
            style={{ y: 0 }}
          >
            <motion.div
              ref={cardRef}
              animate={card}
              onPointerMove={onPointerMove}
              onPointerLeave={onPointerLeave}
              style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
              className={`glass ${liquid ? "glass-liquid" : ""} p-6 sm:p-9`}
            >
              {/* glow 1/2: cubo da Evo (parado: não gira, não inclina, não muda de cor) */}
              <div className="relative mb-6 flex">
                <motion.span
                  animate={cube}
                  initial={{ filter: "drop-shadow(0 0 24px rgba(105,109,255,.55)) drop-shadow(0 0 64px rgba(105,109,255,.35))" }}
                >
                  <Cube size={52} priority />
                </motion.span>
              </div>
              <div className="relative">
                <MaskTitle path={pathname} />
              </div>
              <motion.div
                className="relative -mx-1 overflow-hidden px-1"
                animate={{ height }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 26 }}
              >
                <div ref={innerRef} className="-my-1 py-1">
                  <motion.div animate={contentAnim} transition={{ duration: reduce ? 0.15 : 0.2, ease: EASE }}>
                    <motion.div key={pathname} initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: reduce ? 0.15 : 0.3, ease: EASE }}>
                      {children}
                    </motion.div>
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
          <Phrases />
        </div>
      </div>
    </ShellContext.Provider>
  );
}

/** Link que troca login ↔ cadastro com a transição líquida */
export function ShellLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const { go } = useAuthShell();
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(href, e);
      }}
    >
      {children}
    </a>
  );
}
