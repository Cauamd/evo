"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/useMounted";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useUI } from "@/lib/store/ui";
import { useAuth } from "@/lib/store/auth";
import { firstName } from "@/lib/format";
import { Cube } from "@/components/brand/Logo";
import { useBusinessProfile, useFeature, useModules, usePermissions, useVocab } from "@evo/data";

interface Step {
  target?: string;
  title: string;
  body: string;
}

/** Passos montados pelo perfil do negócio e pelo que está ligado: mostra primeiro o que a pessoa disse que quer resolver. */
function useSteps(): Step[] {
  const { isOwner } = usePermissions();
  const vocab = useVocab();
  const { data: profile } = useBusinessProfile();
  const { modules } = useModules();
  const cobranca = useFeature("cobranca");
  const dre = useFeature("dre-fluxo") && isOwner;
  const filiais = useFeature("filiais") && isOwner;
  const marca = useFeature("marca-propria") && isOwner;
  return useMemo(() => {
    const pains = profile?.pains ?? [];
    const on = (m: string) => (modules as readonly string[]).includes(m);
    const steps: Step[] = [
      { target: "kpis", title: "Seu caixa num relance", body: `Quanto entrou no mês e no ano, seus ${vocab.customers} e o que falta pagar. Atualiza sozinho a cada venda.` },
      { target: "search", title: "Ache qualquer coisa", body: `Busque ${vocab.customer}, ${vocab.product} ou página. Atalho: Ctrl + K.` },
      { target: "nav-vendas", title: "Registre uma venda", body: `Escolha o ${vocab.customer} e os ${vocab.products}. O estoque baixa sozinho e o dinheiro cai no caixa aberto.` },
    ];
    if (pains.includes("stock") && on("stock")) steps.push({ target: "nav-estoque", title: "Estoque sob controle", body: "Entradas, saídas, perdas e o aviso quando algo está acabando." });
    if (pains.includes("profit") && on("cash")) steps.push({ target: "nav-caixa", title: "Caixa e lucro do dia", body: "Abra o caixa de manhã e feche à noite: você vê quanto vendeu e quanto lucrou." });
    if ((pains.includes("team") || (!!profile?.teamSize && profile.teamSize !== "solo")) && on("payroll")) steps.push({ target: "nav-equipe", title: "Equipe e pagamentos", body: "Cadastre quem trabalha com você, a comissão e o dia de pagar. Eu te lembro na véspera." });
    if ((pains.includes("contacts") || pains.includes("collect")) && on("customers")) steps.push({ target: "nav-clientes", title: `Seus ${vocab.customers}`, body: "Contato, histórico de compras e quem ainda está devendo." });
    if (cobranca) steps.push({ target: "nav-cobrancas", title: "Cobre sem correr atrás", body: "Gere Pix ou boleto pela sua conta Asaas. Quando o cliente paga, a venda dá baixa sozinha e a fila de lembretes avisa quem esqueceu." });
    if (dre) steps.push({ target: "nav-financeiro", title: "O mês fechou no azul?", body: "O DRE mostra o lucro de verdade e o fluxo de caixa avisa antes do saldo ficar negativo." });
    if (filiais) steps.push({ target: "nav-unidades", title: "Duas lojas, um painel", body: "Troque a unidade no topo da tela ou veja todas juntas." });
    if (marca) steps.push({ target: "nav-perfil", title: "Com a sua cara", body: "Logo e cores no sistema, nos recibos e no seu site." });
    steps.push({ target: "checklist", title: "Seus primeiros passos", body: "Siga essa lista para deixar o sistema com a cara do seu negócio. Cada item marca sozinho." });
    return steps;
  }, [cobranca, dre, filiais, marca, vocab, profile, modules]);
}

const PAD = 8;

export function Tour() {
  const STEPS = useSteps();
  const mounted = useMounted();
  const open = useUI((s) => s.tourOpen);
  const set = useUI((s) => s.set);
  const name = useAuth((s) => s.session?.name ?? "");
  const pathname = usePathname();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const active = open && pathname === "/dashboard";
  const step = STEPS[i];

  const measure = useCallback(() => {
    if (!step?.target) return setRect(null);
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!el || el.offsetParent === null) return setRect(null);
    setRect(el.getBoundingClientRect());
  }, [step]);

  useEffect(() => {
    if (!active || !step?.target) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    const t = setTimeout(measure, 380);
    return () => clearTimeout(t);
  }, [active, step, measure]);

  useLayoutEffect(() => {
    if (!active) return;
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [active, measure]);

  const close = useCallback(() => {
    set({ tourOpen: false, tourDone: true });
    setI(0);
  }, [set]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setI((x) => Math.min(STEPS.length - 1, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, close]);

  if (!mounted) return null;

  // posição do card: abaixo do alvo se couber, senão acima; centralizado sem alvo
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const cardW = Math.min(360, vw - 32);
  let cardStyle: React.CSSProperties = { left: (vw - cardW) / 2, top: vh / 2 - 120, width: cardW };
  if (rect) {
    const below = rect.bottom + PAD + 16;
    const fitsBelow = below + 220 < vh;
    const rightSide = rect.right + 16 + cardW < vw && rect.height > vh * 0.35;
    let left = Math.min(Math.max(16, rect.left), vw - cardW - 16);
    let top = fitsBelow ? below : Math.max(16, rect.top - PAD - 16 - 220);
    if (rect.width < 300 && rect.left < 320) {
      left = rect.right + PAD + 16;
      top = Math.min(Math.max(16, rect.top - 20), vh - 240);
    } else if (rightSide) {
      left = rect.right + 16;
      top = Math.max(16, rect.top);
    }
    cardStyle = { left, top, width: cardW };
  }

  return createPortal(
    <AnimatePresence>
      {active && (
        <motion.div className="fixed inset-0 z-[120]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Tour de boas-vindas">
          {rect ? (
            <motion.div
              className="pointer-events-none absolute rounded-[22px] border-2 border-lav-deco"
              initial={false}
              animate={{ left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              style={{ boxShadow: "0 0 0 9999px rgba(10,11,30,.74)" }}
            />
          ) : (
            <div className="absolute inset-0 bg-base/75 backdrop-blur-[2px]" />
          )}
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.08 }}
            className="absolute rounded-[20px] border border-[var(--line)] bg-surface-1 p-5 text-lav-clara shadow-[var(--shadow-lg)]"
            style={cardStyle}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {i === 0 && <Cube size={32} />}
                <p className="t-tag text-lav-deco">
                  [{String(i + 1).padStart(2, "0")}/{String(STEPS.length).padStart(2, "0")}]
                </p>
              </div>
              <button onClick={close} aria-label="Pular tour" className="-m-1 rounded-[8px] p-1 text-lav-suave hover:bg-surface-2 hover:text-lav-clara">
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <h2 className="t-h5 mt-3">{i === 0 && name ? `Boas-vindas, ${firstName(name)}.` : step.title}</h2>
            <p className="mt-1.5 text-[14px] leading-[22px] text-lav-suave">{step.body}</p>
            <div className="mt-4 flex items-center gap-1.5" aria-hidden>
              {STEPS.map((_, k) => (
                <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-lav-deco" : "w-1.5 bg-lav-deco/30"}`} />
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <button onClick={close} className="text-[14px] text-lav-suave hover:text-lav-clara">
                Pular
              </button>
              <div className="flex gap-2">
                {i > 0 && (
                  <button onClick={() => setI(i - 1)} className="inline-flex h-9 items-center gap-1.5 rounded-ctl border border-lav-deco/40 px-3 text-[14px] hover:bg-surface-2" aria-label="Passo anterior">
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                )}
                <button
                  autoFocus
                  onClick={() => (i === STEPS.length - 1 ? close() : setI(i + 1))}
                  className="inline-flex h-9 items-center gap-1.5 rounded-ctl bg-lav-clara px-4 text-[14px] font-medium text-ink hover:bg-white"
                >
                  {i === STEPS.length - 1 ? "Começar" : "Próximo"}
                  {i < STEPS.length - 1 && <ArrowRight className="h-4 w-4" strokeWidth={1.75} />}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
